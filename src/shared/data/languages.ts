import type { AssistantLanguageCode } from '@/shared/types'

export interface LanguageOption {
  code: AssistantLanguageCode
  label: string
  nativeName: string
  bcp47: string
  whisperCode: string
  greeting: string
  samplePrompts: string[]
}

export const ASSISTANT_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    bcp47: 'en-IN',
    whisperCode: 'en',
    greeting:
      'Hello! I am EcoSort AI. Tap the microphone or type a question to ask how to segregate or dispose of any waste item.',
    samplePrompts: [
      'Which bin should a greasy pizza box go into?',
      'How do I safely dispose of expired medicines?',
      'Where do old phone batteries and chargers go in KDMC?',
    ],
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    whisperCode: 'hi',
    greeting:
      'नमस्ते! मैं EcoSort AI हूँ। कचरा अलग करने और सही डस्टबिन चुनने के लिए माइक दबाकर बोलें या अपना सवाल लिखें।',
    samplePrompts: [
      'गीला और सूखा कचरा कैसे अलग करें?',
      'खराब CFL बल्ब और बैटरी का निपटान कैसे करें?',
      'चिप्स के खाली पैकेट किस बिन में डालें?',
    ],
  },
  {
    code: 'mr',
    label: 'Marathi',
    nativeName: 'मराठी',
    bcp47: 'mr-IN',
    whisperCode: 'mr',
    greeting:
      'नमस्कार! मी EcoSort AI आहे. ओला, सुका किंवा ई-कचरा कसा वेगळा करायचा हे विचारण्यासाठी माईक दाबा किंवा प्रश्न टाइप करा.',
    samplePrompts: [
      'ओला आणि सुका कचरा कसा वेगळा करावा?',
      'जुने मोबाईल, चार्जर आणि बॅटरी कुठे द्याव्यात?',
      'KDMC घंटागाडीत घरगुती घातक कचरा कसा द्यावा?',
    ],
  },
  {
    code: 'ta',
    label: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47: 'ta-IN',
    whisperCode: 'ta',
    greeting:
      'வணக்கம்! நான் EcoSort AI. குப்பை பிரிப்பு மற்றும் பாதுகாப்பான அகற்றல் குறித்து மைக் மூலம் பேசவும் அல்லது தட்டச்சு செய்யவும்.',
    samplePrompts: [
      'ஈரக் குப்பை மற்றும் உலர் குப்பையை எப்படிப் பிரிப்பது?',
      'பழைய பேட்டரிகள் மற்றும் மின்னணு கழிவுகளை என்ன செய்வது?',
    ],
  },
  {
    code: 'gu',
    label: 'Gujarati',
    nativeName: 'ગુજરાતી',
    bcp47: 'gu-IN',
    whisperCode: 'gu',
    greeting:
      'નમસ્તે! હું EcoSort AI છું. કચરાના વર્ગીકરણ અને નિકાલ માટે માઇક દબાવીને પૂછો અથવા લખો.',
    samplePrompts: [
      'ભીનો અને સૂકો કચરો કેવી રીતે અલગ કરવો?',
      'જૂની દવાઓ અને બેટરીનો નિકાલ કેવી રીતે કરવો?',
    ],
  },
  {
    code: 'bn',
    label: 'Bengali',
    nativeName: 'বাংলা',
    bcp47: 'bn-IN',
    whisperCode: 'bn',
    greeting:
      'নমস্কার! আমি EcoSort AI। বর্জ্য পৃথকীকরণ ও সঠিক নিষ্পত্তি জানতে মাইক্রোফোনে বলুন বা প্রশ্ন লিখুন।',
    samplePrompts: [
      'ভেজা ও শুকনো বর্জ্য কীভাবে আলাদা করব?',
      'পুরনো ব্যাটারি ও ই-বর্জ্য কোথায় ফেলব?',
    ],
  },
  {
    code: 'es',
    label: 'Spanish',
    nativeName: 'Español',
    bcp47: 'es-ES',
    whisperCode: 'es',
    greeting:
      '¡Hola! Soy EcoSort AI. Pulsa el micrófono o escribe para saber en qué contenedor va cualquier residuo.',
    samplePrompts: [
      '¿Dónde tiro una caja de pizza con grasa?',
      '¿Cómo reciclo baterías y cables viejos?',
    ],
  },
  {
    code: 'fr',
    label: 'French',
    nativeName: 'Français',
    bcp47: 'fr-FR',
    whisperCode: 'fr',
    greeting:
      'Bonjour ! Je suis EcoSort AI. Appuyez sur le micro ou écrivez pour savoir comment trier vos déchets.',
    samplePrompts: [
      'Dans quelle poubelle jeter un carton de pizza gras ?',
      'Comment recycler les piles et anciens téléphones ?',
    ],
  },
]

export function getLanguageOption(code: string): LanguageOption {
  return (
    ASSISTANT_LANGUAGES.find((l) => l.code === code) || ASSISTANT_LANGUAGES[0]
  )
}
