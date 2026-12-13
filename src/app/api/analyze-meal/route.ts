import { NextResponse, type NextRequest } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { requireApiAuth } from '@/lib/server-auth';
import { round1, sanitizeNonNegative } from '@/lib/nutrition';
import type { AnalyzeMealResponse, ConfidenceLevel } from '@/types/nutrition';

const VALID_CONFIDENCE: ConfidenceLevel[] = ['عالية', 'متوسطة', 'منخفضة'];

const MEAL_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    meal_title: {
      type: Type.STRING,
      description: 'اسم واضح ومختصر للوجبة باللغة العربية',
    },
    overall_confidence: {
      type: Type.STRING,
      enum: ['عالية', 'متوسطة', 'منخفضة'],
      description: 'درجة الثقة الإجمالية في التقدير البصري للوجبة',
    },
    items: {
      type: Type.ARRAY,
      description: 'قائمة بجميع المكونات الغذائية في الوجبة بشكل منفصل',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'اسم المكون باللغة العربية',
          },
          min_grams: {
            type: Type.NUMBER,
            description: 'الحد الأدنى التقديري للوزن بالجرام',
          },
          max_grams: {
            type: Type.NUMBER,
            description: 'الحد الأقصى التقديري للوزن بالجرام',
          },
          estimated_grams: {
            type: Type.NUMBER,
            description: 'التقدير المبدئي الأكثر واقعية للوزن بالجرام',
          },
          calories_per_100g: {
            type: Type.NUMBER,
            description: 'السعرات الحرارية لكل 100 جرام',
          },
          protein_per_100g: {
            type: Type.NUMBER,
            description: 'البروتين بالجرام لكل 100 جرام',
          },
          carbs_per_100g: {
            type: Type.NUMBER,
            description: 'الكربوهيدرات بالجرام لكل 100 جرام',
          },
          fat_per_100g: {
            type: Type.NUMBER,
            description: 'الدهون بالجرام لكل 100 جرام',
          },
          confidence_note: {
            type: Type.STRING,
            description:
              'سبب دقة أو عدم دقة تقدير هذا المكون تحديداً (مثل إخفاء الصلصة أو عدم وضوح العمق)',
          },
        },
        required: [
          'name',
          'min_grams',
          'max_grams',
          'estimated_grams',
          'calories_per_100g',
          'protein_per_100g',
          'carbs_per_100g',
          'fat_per_100g',
          'confidence_note',
        ],
      },
    },
  },
  required: ['meal_title', 'overall_confidence', 'items'],
};

const SYSTEM_INSTRUCTION = `أنت خبير تغذية سريرية وتحليل مكونات الوجبات بدقة عالية، خاصة الأطباق العربية والخليجية والعالمية.
مهمتك تحليل صورة الوجبة (أو وصفها النصي) وإرجاع تقدير واقعي ومفصل لكل مكون على حدة لمساعدة المستخدم على مراجعة الأوزان يدوياً.

قواعد صارمة للدقة:
1. افصل كل مكون ظاهر بوضوح (مثل: البروتين، الأرز/النشويات، الخضار، الصلصات، المكسرات، الخبز).
2. أعطِ قيماً غذائية واقعية لكل 100 جرام للمكون بحالته الظاهرة (مطبوخ أو نيء حسب الصورة).
3. قدّر مدى الوزن الواقعي (min_grams و max_grams) وتقديراً مبدئياً (estimated_grams) يقع بينهما، بالاعتماد على المرجعيات البصرية (حجم الطبق، الشوكة، الكوب).
4. في confidence_note لكل مكون: اذكر بصدق سبب الدقة (مثلاً: شريحة واضحة الأبعاد) أو سبب عدم الدقة (مثلاً: عمق الصحن غير مرئي، احتمال وجود زيت طبخ خفي، تداخل المكونات).
5. لا تبالغ في الثقة: اختر "عالية" فقط عندما تكون المكونات منفصلة وواضحة جداً، و"متوسطة" للوجبات الاعتيادية، و"منخفضة" للأطباق المختلطة أو المغطاة بالصلصات أو الصور غير الواضحة.
6. اكتب جميع الأسماء والملاحظات باللغة العربية الواضحة.`;

export async function POST(request: NextRequest) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'مفتاح GEMINI_API_KEY غير مضبوط في متغيرات البيئة.' },
      { status: 503 }
    );
  }

  try {
    let imageBase64 = '';
    let mimeType = 'image/jpeg';
    let hint = '';

    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const imageFile = formData.get('image');
      const hintVal = formData.get('hint');
      if (typeof hintVal === 'string') hint = hintVal.trim();

      if (imageFile instanceof File && imageFile.size > 0) {
        if (imageFile.size > 10 * 1024 * 1024) {
          return NextResponse.json(
            { error: 'حجم الصورة يتجاوز الحد المسموح (10 ميجابايت).' },
            { status: 400 }
          );
        }
        const buffer = Buffer.from(await imageFile.arrayBuffer());
        imageBase64 = buffer.toString('base64');
        mimeType = imageFile.type || 'image/jpeg';
      }
    } else {
      const body = await request.json().catch(() => ({}));
      if (typeof body?.imageBase64 === 'string') {
        const raw = body.imageBase64.trim();
        const dataUrlMatch = raw.match(/^data:([^;]+);base64,(.+)$/);
        if (dataUrlMatch) {
          mimeType = dataUrlMatch[1];
          imageBase64 = dataUrlMatch[2];
        } else {
          imageBase64 = raw;
        }
      }
      if (typeof body?.mimeType === 'string' && body.mimeType.trim()) {
        mimeType = body.mimeType.trim();
      }
      if (typeof body?.hint === 'string') {
        hint = body.hint.trim();
      }
    }

    if (!imageBase64 && !hint) {
      return NextResponse.json(
        { error: 'يرجى إرفاق صورة للوجبة أو كتابة وصف للمكونات.' },
        { status: 400 }
      );
    }

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      });
    }

    const userPrompt = hint
      ? `حلل هذه الوجبة بدقة مع مراعاة ملاحظة المستخدم التالية: "${hint}". افصل كل مكون مع مدى الوزن والقيم الغذائية لكل 100 جرام.`
      : 'حلل هذه الوجبة بدقة وافصل كل مكون مع مدى الوزن والقيم الغذائية لكل 100 جرام وسبب درجة الدقة لكل مكون.';

    parts.push({ text: userPrompt });

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: MEAL_ANALYSIS_SCHEMA,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: 'لم يتمكن النموذج من إرجاع تحليل للوجبة. حاول مرة أخرى.' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as Partial<AnalyzeMealResponse>;
    const confidence: ConfidenceLevel = VALID_CONFIDENCE.includes(
      parsed.overall_confidence as ConfidenceLevel
    )
      ? (parsed.overall_confidence as ConfidenceLevel)
      : 'متوسطة';

    const items = Array.isArray(parsed.items)
      ? parsed.items
          .filter((item) => item && typeof item.name === 'string' && item.name.trim())
          .map((item) => {
            const est = round1(Math.max(1, sanitizeNonNegative(item.estimated_grams, 100)));
            const minRaw = round1(sanitizeNonNegative(item.min_grams, Math.round(est * 0.75)));
            const maxRaw = round1(sanitizeNonNegative(item.max_grams, Math.round(est * 1.25)));
            const minGrams = Math.min(minRaw, est);
            const maxGrams = Math.max(maxRaw, est);

            return {
              name: item.name.trim(),
              min_grams: minGrams,
              max_grams: maxGrams,
              estimated_grams: est,
              calories_per_100g: round1(sanitizeNonNegative(item.calories_per_100g, 0)),
              protein_per_100g: round1(sanitizeNonNegative(item.protein_per_100g, 0)),
              carbs_per_100g: round1(sanitizeNonNegative(item.carbs_per_100g, 0)),
              fat_per_100g: round1(sanitizeNonNegative(item.fat_per_100g, 0)),
              confidence_note:
                typeof item.confidence_note === 'string' && item.confidence_note.trim()
                  ? item.confidence_note.trim()
                  : 'تقدير بصري تقريبي يحتاج للتحقق بالوزن اليدوي.',
            };
          })
      : [];

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'لم يتم التعرف على مكونات غذائية واضحة. جرب صورة أوضح أو أضف وصفاً نصياً.' },
        { status: 422 }
      );
    }

    const result: AnalyzeMealResponse = {
      meal_title:
        typeof parsed.meal_title === 'string' && parsed.meal_title.trim()
          ? parsed.meal_title.trim()
          : 'وجبة محللة',
      overall_confidence: confidence,
      items,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('Analyze meal error:', error);
    const message =
      error instanceof Error && error.message
        ? `تعذر تحليل الوجبة: ${error.message}`
        : 'حدث خطأ أثناء تحليل الوجبة عبر Gemini.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
