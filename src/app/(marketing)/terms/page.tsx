import { getI18n } from "@/i18n/server";
import { LegalDoc } from "../legal-doc";

// Draft terms. Must be reviewed by legal counsel before public launch.
const ar = [
  { h: "الخدمة", p: ["تتيح MenusaaS للمطاعم إنشاء منيو رقمي واستقبال الطلبات وإدارتها. يتحمل المطعم مسؤولية دقة الأسعار والمحتوى وجودة المنتجات وخدمة عملائه."] },
  { h: "الحسابات", p: ["يجب تقديم معلومات صحيحة والحفاظ على سرية بيانات الدخول. صاحب المطعم مسؤول عن الصلاحيات الممنوحة لموظفيه."] },
  { h: "الاشتراكات والدفع", p: ["تُحتسب الاشتراكات المدفوعة شهرياً أو سنوياً وفق الباقة المختارة، والأسعار لا تشمل ضريبة القيمة المضافة. يتم تفعيل الباقة بعد تأكيد الدفع. عند انتهاء الاشتراك أو إلغائه يتحول الحساب لحدود الباقة المجانية دون حذف البيانات."] },
  { h: "الاستخدام المقبول", p: ["يُمنع استخدام المنصة لأي نشاط مخالف للأنظمة أو محتوى مضلل أو محاولة الوصول لبيانات الآخرين أو تعطيل الخدمة."] },
  { h: "التقارير والضرائب", p: ["التقارير في المنصة تشغيلية ولا تعد نظاماً محاسبياً أو فواتير ضريبية معتمدة. المطعم مسؤول عن التزاماته الضريبية والنظامية."] },
  { h: "الإيقاف والإنهاء", p: ["يحق لـ MenusaaS إيقاف الحساب عند مخالفة الشروط أو عدم السداد مع توضيح السبب. يمكن للمطعم طلب إغلاق حسابه وتصدير بياناته."] },
  { h: "حدود المسؤولية", p: ["تُقدم الخدمة وفق أفضل الجهود، ولا تتحمل MenusaaS مسؤولية الخسائر غير المباشرة الناتجة عن انقطاع الخدمة أو أخطاء إدخال البيانات من المطعم."] },
];
const en = [
  { h: "The service", p: ["MenusaaS lets restaurants create a digital menu and receive and manage orders. The restaurant is responsible for the accuracy of prices and content, product quality and customer service."] },
  { h: "Accounts", p: ["Provide accurate information and keep your credentials confidential. Restaurant owners are responsible for permissions granted to their staff."] },
  { h: "Subscriptions and payment", p: ["Paid subscriptions are billed monthly or yearly per the selected plan; prices exclude VAT. Plans are activated after payment is confirmed. When a subscription ends or is cancelled, the account moves to Free plan limits without deleting data."] },
  { h: "Acceptable use", p: ["Using the platform for unlawful activity, misleading content, attempting to access others' data or disrupting the service is prohibited."] },
  { h: "Reports and tax", p: ["Reports are operational and are not an accounting system or certified tax invoices. Restaurants are responsible for their own tax and regulatory obligations."] },
  { h: "Suspension and termination", p: ["MenusaaS may suspend an account for breach of these terms or non-payment, stating the reason. Restaurants may request account closure and export of their data."] },
  { h: "Limitation of liability", p: ["The service is provided on a best-effort basis; MenusaaS is not liable for indirect losses from service interruptions or data-entry errors by the restaurant."] },
];

export default async function TermsPage() {
  const { d, locale } = await getI18n();
  return <LegalDoc title={d.legal.termsTitle} updated={`${d.legal.updated}: 2026-11-30`} sections={locale === "en" ? en : ar} />;
}
