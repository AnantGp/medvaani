export const languages = ['en', 'hi', 'es', 'zh'] as const
export type Language = typeof languages[number]

type Copy = {
  back: string; signIn: string; create: string; signedIn: string;
  signInDescription: string; createDescription: string; signedInAs: string;
  email: string; password: string; showPassword: string; hidePassword: string; hint: string;
  haveAccount: string; newHere: string; working: string; open: string; signOut: string;
  preview: string; errors: Record<string, string>;
}

export const copy: Record<Language, Copy> = {
  en: {
    back: 'Back to MedVaani', signIn: 'Sign in', create: 'Create an account', signedIn: 'You’re signed in',
    signInDescription: 'Use your email and password to sign in to MedVaani.',
    createDescription: 'Choose an email and password for your MedVaani account.',
    signedInAs: 'Your MedVaani account', email: 'Email address', password: 'Password',
    showPassword: 'Show password', hidePassword: 'Hide password', hint: 'Use at least 12 characters.',
    haveAccount: 'Already have an account?', newHere: 'New to MedVaani?', working: 'Please wait…',
    open: 'Open MedVaani', signOut: 'Sign out',
    preview: 'Accounts are unavailable on this deployment. You can still use MedVaani as a guest.',
    errors: {
      invalid_email: 'Enter a valid email address.',
      invalid_password: 'Use a password between 12 and 128 characters.',
      account_exists: 'An account already uses this email. Try signing in.',
      invalid_credentials: 'Check your email and password and try again.',
      too_many_attempts: 'Too many attempts. Wait a few minutes and try again.',
      accounts_unavailable: 'Accounts are unavailable right now. Please try again later.',
      request_failed: 'The request couldn’t finish. Please try again.',
    },
  },
  hi: {
    back: 'MedVaani पर वापस जाएँ', signIn: 'साइन इन करें', create: 'खाता बनाएँ', signedIn: 'आप साइन इन हैं',
    signInDescription: 'MedVaani में साइन इन करने के लिए अपना ईमेल और पासवर्ड डालें।',
    createDescription: 'अपने MedVaani खाते के लिए ईमेल और पासवर्ड चुनें।',
    signedInAs: 'आपका MedVaani खाता', email: 'ईमेल पता', password: 'पासवर्ड',
    showPassword: 'पासवर्ड दिखाएँ', hidePassword: 'पासवर्ड छिपाएँ', hint: 'कम से कम 12 अक्षर इस्तेमाल करें।',
    haveAccount: 'पहले से खाता है?', newHere: 'MedVaani पहली बार इस्तेमाल कर रहे हैं?', working: 'कृपया प्रतीक्षा करें…',
    open: 'MedVaani खोलें', signOut: 'साइन आउट करें',
    preview: 'इस संस्करण में खाते उपलब्ध नहीं हैं। आप अतिथि के रूप में MedVaani इस्तेमाल कर सकते हैं।',
    errors: {
      invalid_email: 'सही ईमेल पता डालें।',
      invalid_password: '12 से 128 अक्षरों का पासवर्ड चुनें।',
      account_exists: 'इस ईमेल से पहले से खाता है। साइन इन करें।',
      invalid_credentials: 'ईमेल और पासवर्ड जाँचकर फिर कोशिश करें।',
      too_many_attempts: 'बहुत बार कोशिश की गई। कुछ मिनट बाद फिर कोशिश करें।',
      accounts_unavailable: 'खाते अभी उपलब्ध नहीं हैं। थोड़ी देर बाद फिर कोशिश करें।',
      request_failed: 'काम पूरा नहीं हुआ। फिर कोशिश करें।',
    },
  },
  es: {
    back: 'Volver a MedVaani', signIn: 'Iniciar sesión', create: 'Crear una cuenta', signedIn: 'Sesión iniciada',
    signInDescription: 'Usa tu correo y contraseña para acceder a MedVaani.',
    createDescription: 'Elige un correo y una contraseña para tu cuenta de MedVaani.',
    signedInAs: 'Tu cuenta de MedVaani', email: 'Correo electrónico', password: 'Contraseña',
    showPassword: 'Mostrar contraseña', hidePassword: 'Ocultar contraseña', hint: 'Usa al menos 12 caracteres.',
    haveAccount: '¿Ya tienes una cuenta?', newHere: '¿Es tu primera vez en MedVaani?', working: 'Espera un momento…',
    open: 'Abrir MedVaani', signOut: 'Cerrar sesión',
    preview: 'Las cuentas no están disponibles en esta versión. Puedes seguir usando MedVaani como invitado.',
    errors: {
      invalid_email: 'Introduce un correo electrónico válido.',
      invalid_password: 'Usa una contraseña de entre 12 y 128 caracteres.',
      account_exists: 'Ya existe una cuenta con ese correo. Intenta iniciar sesión.',
      invalid_credentials: 'Comprueba tu correo y contraseña y vuelve a intentarlo.',
      too_many_attempts: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
      accounts_unavailable: 'Las cuentas no están disponibles por el momento. Inténtalo más tarde.',
      request_failed: 'No se pudo completar la solicitud. Inténtalo de nuevo.',
    },
  },
  zh: {
    back: '返回 MedVaani', signIn: '登录', create: '创建账户', signedIn: '已登录',
    signInDescription: '使用电子邮箱和密码登录 MedVaani。',
    createDescription: '为你的 MedVaani 账户设置电子邮箱和密码。',
    signedInAs: '你的 MedVaani 账户', email: '电子邮箱', password: '密码',
    showPassword: '显示密码', hidePassword: '隐藏密码', hint: '请使用至少 12 个字符。',
    haveAccount: '已有账户？', newHere: '第一次使用 MedVaani？', working: '请稍候…',
    open: '打开 MedVaani', signOut: '退出登录',
    preview: '此版本暂未开通账户功能。你仍可以访客身份使用 MedVaani。',
    errors: {
      invalid_email: '请输入有效的电子邮箱地址。',
      invalid_password: '请使用 12 至 128 个字符的密码。',
      account_exists: '此邮箱已有账户，请登录。',
      invalid_credentials: '请核对邮箱和密码后重试。',
      too_many_attempts: '尝试次数过多，请等待几分钟后重试。',
      accounts_unavailable: '账户功能暂不可用，请稍后重试。',
      request_failed: '请求未能完成，请重试。',
    },
  },
}
