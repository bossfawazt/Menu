import { getI18n } from "@/i18n/server";
import { LegalDoc } from "../legal-doc";

// Draft aligned with the Saudi Personal Data Protection Law (PDPL). Must be reviewed by legal counsel before launch.
const ar = [
  { h: "من نحن", p: ["MenusaaS منصة برمجية تقدم للمطاعم والمقاهي منيو رقمياً ونظاماً لإدارة الطلبات. يكون المطعم هو المتحكم في بيانات عملائه، وتعمل MenusaaS كجهة معالجة نيابة عنه."] },
  { h: "البيانات التي نجمعها", p: ["أصحاب المطاعم وموظفوهم: الاسم، البريد الإلكتروني، رقم الجوال، وبيانات النشاط التجاري والفروع.", "عملاء المطاعم: نجمع الحد الأدنى اللازم لتنفيذ الطلب فقط، مثل الاسم ورقم الجوال عندما يطلبهما المطعم، وملاحظات الطلب. لا يلزم إنشاء حساب لتصفح المنيو أو الطلب.", "بيانات تقنية محدودة لأغراض الأمان ومنع إساءة الاستخدام."] },
  { h: "كيف نستخدم البيانات", p: ["تقديم الخدمة وتنفيذ الطلبات، وإدارة الاشتراكات والفوترة، وحماية المنصة من الاحتيال وإساءة الاستخدام، والوفاء بالالتزامات النظامية."] },
  { h: "المشاركة والإفصاح", p: ["لا نبيع البيانات الشخصية. لا يمكن لأي مطعم الوصول إلى بيانات مطعم آخر. يتم الوصول الاستثنائي من فريق الدعم فقط لمدة محددة وبسبب موثق، ويظهر ذلك لصاحب المطعم في سجل العمليات."] },
  { h: "الحفظ والأمان", p: ["تُحفظ البيانات في قاعدة بيانات مشفرة أثناء النقل، مع عزل بيانات كل مطعم على مستوى قاعدة البيانات وسياسات صلاحيات صارمة ونسخ احتياطي دوري."] },
  { h: "حقوقك", p: ["يحق لك الاطلاع على بياناتك وتصحيحها وطلب حذفها أو تقييد معالجتها وفق نظام حماية البيانات الشخصية. للتواصل بشأن الخصوصية استخدم صفحة الدعم أو بيانات التواصل في الموقع."] },
];
const en = [
  { h: "Who we are", p: ["MenusaaS is a software platform providing restaurants and cafés with a digital menu and order management. Each restaurant is the controller of its customers' data; MenusaaS acts as a processor on its behalf."] },
  { h: "Data we collect", p: ["Restaurant owners and staff: name, email, mobile number, business and branch details.", "Restaurant customers: only the minimum needed to fulfil an order, such as name and mobile number when the restaurant requires them, and order notes. No account is needed to browse or order.", "Limited technical data for security and abuse prevention."] },
  { h: "How we use data", p: ["To provide the service and fulfil orders, manage subscriptions and billing, protect the platform from fraud and abuse, and meet legal obligations."] },
  { h: "Sharing and disclosure", p: ["We do not sell personal data. No restaurant can access another restaurant's data. Exceptional support access is time-limited, requires a recorded reason, and is visible to the restaurant owner in the audit log."] },
  { h: "Retention and security", p: ["Data is stored in a database encrypted in transit, with per-restaurant isolation enforced at the database level, strict access policies and regular backups."] },
  { h: "Your rights", p: ["You may access, correct, request deletion of, or restrict processing of your data in line with the Saudi Personal Data Protection Law. Contact us via the support page or the contact details on the website."] },
];

export default async function PrivacyPage() {
  const { d, locale } = await getI18n();
  return <LegalDoc title={d.legal.privacyTitle} updated={`${d.legal.updated}: 2026-11-30`} sections={locale === "en" ? en : ar} />;
}
