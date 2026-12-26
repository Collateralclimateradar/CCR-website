// The legal page in both languages. It must describe what the site really does:
// if a form, analytics, cookies or a new host is added, change this text first.
// {mail} and {github} become links.
export const en = {
  file: 'legal.html', other: 'legal-ar.html', home: 'index.html', back: 'Back to the site',
  title: 'Privacy, cookies and terms', updated: 'Last updated: 26 December 2026',
  description: 'How the CCR website handles personal data, why it sets no cookies, and the terms for using it.',
  links: { privacy: 'Privacy', cookies: 'Cookies', terms: 'Terms of use' }, linksLabel: 'Legal',
  contactNote: 'Please do not send customer data or confidential bank information by email.', contactLink: 'How we handle your email',
  intro: 'This page covers this website only. Use of the CCR platform by a bank is governed by a separate written agreement.',
  sections: [
    { id: 'privacy', h: 'Privacy', parts: [
      ['Who we are', ['This website presents CCR, Collateral Climate Radar. Its founders, Moussa Mohamed and Moustafa Mohamed, are responsible for it. You can reach us at {mail}.']],
      ['What this website collects', ['We do not ask you for any personal data on this website. It has no forms, accounts, analytics, advertising or tracking.', 'The website is hosted on GitHub Pages. GitHub logs the IP addresses of visitors for security. We do not receive those logs. See the {github}.']],
      ['If you email us', ['We receive your email address and whatever you choose to write. We use it to reply, to arrange a demo and to follow up on your request. We do not sell it, and we do not use it for advertising.', 'Our mailbox is provided by Google, so Google processes the messages. Google and GitHub may process data outside the United Arab Emirates.', 'We keep your messages for as long as we need them to deal with your request, or for as long as the law requires.', 'Please do not send customer data or confidential bank information by email.']],
      ['Your choices', ['You can ask us for a copy of the personal data we hold about you, or ask us to correct or delete it. Write to {mail}. We may need to confirm who you are first.']],
    ] },
    { id: 'cookies', h: 'Cookies', parts: [
      ['We set no cookies', ['This website sets no cookies, so there is no cookie banner to accept.']],
      ['What is saved on your device', ['If you switch between light and dark mode, your browser saves that choice under the name “ccr-site.theme”. It holds only the word “light” or “dark”, stays on your device and is not sent to us. You can remove it by clearing the site data in your browser.']],
    ] },
    { id: 'terms', h: 'Terms of use', parts: [
      ['General information only', ['This website describes a product in general terms. It is not financial, investment, credit, valuation, insurance, legal or engineering advice, and it is not an offer or a contract. Features may change. What a bank receives is set out only in a written agreement.']],
      ['Examples are invented', ['The properties, loans, amounts, rates, hazard levels, bank and map points shown on this website are invented. They do not describe a real building, customer, bank or emirate, and must not be used to judge the climate risk of any place.']],
      ['Limits of climate screening', ['The screening shown here works at emirate level. It is not a survey or valuation of a property and does not predict damage or loss. A stress test is a hypothetical scenario. Decisions about loans and customers remain with the bank.']],
      ['AI explanations', ['Text written by AI can contain mistakes. The bank’s staff should check it against the figures calculated by CCR before relying on it.']],
      ['No official endorsement', ['Nothing on this website means that the Central Bank of the UAE or any other authority has approved, certified or endorsed CCR.']],
      ['Maps', ['Maps are simplified illustrations. They express no opinion on borders, sovereignty or the status of any territory or island.']],
      ['Ownership', ['The CCR name, logo, text and design on this website may not be copied or used commercially without our written permission. Third-party parts remain under their own licences, listed below.']],
      ['Liability', ['We try to keep this website correct and available, but we provide it as it is, without a guarantee. As far as the law allows, we are not liable for loss that results from relying on it. Nothing here limits liability that the law does not allow us to limit.']],
      ['Links and changes', ['We are not responsible for websites we link to. We may update this page, and the date at the top shows the latest version.']],
    ] },
    { id: 'credits', h: 'Third-party parts', parts: [
      ['', ['Fonts: Inter, © The Inter Project Authors, and IBM Plex Sans Arabic, © IBM Corp., both under the SIL Open Font License 1.1.', 'Animation: GSAP, © GreenSock, under its standard licence.', 'Coastline and borders: Natural Earth, public domain.']],
    ] },
  ],
};

export const ar = {
  file: 'legal-ar.html', other: 'legal.html', home: 'ar.html', back: 'العودة إلى الموقع',
  title: 'الخصوصية وملفات تعريف الارتباط وشروط الاستخدام', updated: 'آخر تحديث: 26 ديسمبر 2026',
  description: 'كيف يتعامل موقع CCR مع البيانات الشخصية، ولماذا لا يستخدم ملفات تعريف الارتباط، وشروط استخدامه.',
  links: { privacy: 'الخصوصية', cookies: 'ملفات تعريف الارتباط', terms: 'شروط الاستخدام' }, linksLabel: 'روابط قانونية',
  contactNote: 'يُرجى عدم إرسال بيانات عملاء أو معلومات مصرفية سرية عبر البريد الإلكتروني.', contactLink: 'كيف نتعامل مع رسالتك',
  intro: 'تخص هذه الصفحة هذا الموقع فقط. أما استخدام البنك لمنصة CCR فيخضع لاتفاقية مكتوبة منفصلة.',
  sections: [
    { id: 'privacy', h: 'الخصوصية', parts: [
      ['من نحن', ['يعرّف هذا الموقع بمنصة CCR، رادار مخاطر المناخ للضمانات العقارية. والمسؤولان عنه هما مؤسساها موسى محمد ومصطفى محمد. يمكنك مراسلتنا على {mail}.']],
      ['ما الذي يجمعه الموقع', ['لا نطلب منك أي بيانات شخصية في هذا الموقع. فلا توجد فيه نماذج أو حسابات أو أدوات تحليل أو إعلانات أو تتبّع.', 'يُستضاف الموقع على خدمة GitHub Pages، وتسجّل شركة GitHub عناوين IP للزوار لأغراض أمنية. ولا تصل إلينا هذه السجلات. راجع {github}.']],
      ['إذا راسلتنا', ['يصلنا عنوان بريدك الإلكتروني وما تختار كتابته. ونستخدمه للرد عليك وترتيب العرض التوضيحي ومتابعة طلبك. ولا نبيعه، ولا نستخدمه في الإعلانات.', 'تقدّم شركة Google خدمة بريدنا، ولذلك تعالج هذه الرسائل. وقد تعالج Google وGitHub البيانات خارج دولة الإمارات العربية المتحدة.', 'نحتفظ برسائلك طوال المدة اللازمة للتعامل مع طلبك، أو المدة التي يفرضها القانون.', 'يُرجى عدم إرسال بيانات عملاء أو معلومات مصرفية سرية عبر البريد الإلكتروني.']],
      ['خياراتك', ['يمكنك أن تطلب نسخة من بياناتك الشخصية الموجودة لدينا، أو تصحيحها، أو حذفها. راسلنا على {mail}. وقد نحتاج إلى التحقق من هويتك أولًا.']],
    ] },
    { id: 'cookies', h: 'ملفات تعريف الارتباط (الكوكيز)', parts: [
      ['لا نستخدم ملفات تعريف الارتباط', ['لا يضع هذا الموقع أي ملفات تعريف ارتباط، ولذلك لا يظهر لك طلب للموافقة عليها.']],
      ['ما يُحفظ على جهازك', ['إذا بدّلت بين الوضع الفاتح والوضع الداكن، يحفظ متصفحك اختيارك باسم “ccr-site.theme”. ولا يحتوي إلا على كلمة light أو dark، ويبقى على جهازك ولا يُرسل إلينا. ويمكنك حذفه بمسح بيانات الموقع من المتصفح.']],
    ] },
    { id: 'terms', h: 'شروط الاستخدام', parts: [
      ['معلومات عامة فقط', ['يصف هذا الموقع منتجًا بصورة عامة. وهو ليس استشارة مالية أو استثمارية أو ائتمانية أو تقييمية أو تأمينية أو قانونية أو هندسية، وليس عرضًا ملزمًا ولا عقدًا. وقد تتغير الخصائص. وما يحصل عليه البنك تحدده اتفاقية مكتوبة فقط.']],
      ['الأمثلة غير حقيقية', ['العقارات والقروض والمبالغ والنسب ومستويات الخطر والبنك ونقاط الخريطة المعروضة في هذا الموقع افتراضية. وهي لا تصف مبنى أو عميلًا أو بنكًا أو إمارة في الواقع، ولا يجوز استخدامها للحكم على الخطر المناخي في أي مكان.']],
      ['حدود الفحص المناخي', ['الفحص المعروض هنا على مستوى الإمارة. وهو ليس معاينة للعقار ولا تقييمًا له، ولا يتنبأ بضرر أو خسارة. واختبار الضغط سيناريو افتراضي. وتبقى القرارات المتعلقة بالقروض والعملاء للبنك.']],
      ['شرح الذكاء الاصطناعي', ['قد يحتوي النص الذي يكتبه الذكاء الاصطناعي على أخطاء. وعلى موظفي البنك مراجعته مع الأرقام التي حسبها CCR قبل الاعتماد عليه.']],
      ['لا اعتماد رسميًا', ['لا يعني أي شيء في هذا الموقع أن مصرف الإمارات العربية المتحدة المركزي أو أي جهة أخرى قد وافقت على CCR أو اعتمدته أو أوصت به.']],
      ['الخرائط', ['الخرائط رسوم توضيحية مبسّطة، ولا تعبّر عن أي رأي بشأن الحدود أو السيادة أو وضع أي إقليم أو جزيرة.']],
      ['الملكية', ['لا يجوز نسخ اسم CCR أو شعاره أو نصوص هذا الموقع أو تصميمه أو استخدامها تجاريًا دون إذن مكتوب منا. وتبقى مكوّنات الأطراف الأخرى خاضعة لتراخيصها المذكورة أدناه.']],
      ['المسؤولية', ['نحرص على صحة هذا الموقع وتوفّره، لكننا نقدّمه كما هو دون ضمان. وفي الحدود التي يسمح بها القانون، لا نتحمل المسؤولية عن خسارة ناتجة عن الاعتماد عليه. ولا يحدّ ذلك من أي مسؤولية لا يجيز القانون الحد منها.']],
      ['الروابط والتغييرات', ['لسنا مسؤولين عن المواقع التي نضع روابط إليها. وقد نحدّث هذه الصفحة، ويبيّن التاريخ في أعلاها أحدث نسخة.']],
    ] },
    { id: 'credits', h: 'مكوّنات من أطراف أخرى', parts: [
      ['', ['الخطوط: Inter، © The Inter Project Authors، وIBM Plex Sans Arabic، © IBM Corp.، وكلاهما برخصة SIL Open Font License 1.1.', 'الحركة: GSAP، © GreenSock، برخصتها القياسية.', 'خط الساحل والحدود: Natural Earth، ملكية عامة.']],
    ] },
  ],
};
