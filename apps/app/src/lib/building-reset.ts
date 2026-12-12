export const resetOptions = {
  finance: {
    label: "اطلاعات مالی",
    detail:
      "دوره‌ها، فیش‌ها، هزینه‌ها، دریافت‌ها، پرداخت‌ها، مانده‌ها، مبالغ ثابت و اعلان‌های مالی پاک می‌شوند.",
  },
  accounts: {
    label: "حساب‌های ساکنان و حسابداران",
    detail:
      "عضویت و اعلان‌های این ساختمان برای آن‌ها حذف می‌شود. حساب ورود و عضویت در ساختمان‌های دیگر باقی می‌ماند.",
  },
  units: {
    label: "واحدها",
    detail:
      "همراه واحدها، اطلاعات مالی، مشخصات ساکنان، قرائت‌ها، رأی‌ها، رزروها و اطلاعیه‌های زمان‌بندی‌شدهٔ هر واحد حذف می‌شوند. اعضا و تعمیرات از واحدها جدا می‌شوند.",
  },
  occupants: {
    label: "مشخصات مالکان و مستأجران",
    detail:
      "نام‌ها، پلاک خودرو، تاریخ و سوابق اجاره و تسویه حذف می‌شوند. تعداد نفرات تغییر نمی‌کند.",
  },
  categories: {
    label: "دسته‌های هزینه و قواعد تقسیم",
    detail:
      "اطلاعات مالی و دسته‌های سفارشی حذف و دسته‌های پیش‌فرض جایگزین می‌شوند.",
  },
  bank: {
    label: "حساب بانکی ساختمان",
    detail: "شماره حساب یا کارت و شبای دریافت شارژ پاک می‌شوند.",
  },
  meters: {
    label: "کنتورهای فرعی",
    detail: "قرائت‌ها، نرخ‌ها و مبلغ مصرف هر واحد حذف می‌شوند.",
  },
  maintenance: {
    label: "تعمیرات و نگهداری",
    detail:
      "درخواست‌های تعمیر حذف می‌شوند. هزینه‌های ثبت‌شده را می‌توانید جداگانه پاک کنید.",
  },
  chat: {
    label: "گفت‌وگوی ساختمان",
    detail: "همهٔ پیام‌ها و تصاویر گروه حذف می‌شوند.",
  },
  notifications: {
    label: "اعلان‌ها و اطلاعیه‌ها",
    detail: "پیام‌های ارسالی داخل اپ و اطلاعیه‌های زمان‌بندی‌شده حذف می‌شوند.",
  },
  polls: {
    label: "نظرسنجی‌ها",
    detail: "همهٔ نظرسنجی‌های باز و بسته و رأی‌ها حذف می‌شوند.",
  },
  amenities: {
    label: "مشاعات و رزروها",
    detail: "امکانات، تعرفه‌ها، قوانین استفاده و رزروها حذف می‌شوند.",
  },
  settings: {
    label: "تنظیمات ساختمان",
    detail:
      "شهر و نشانی پاک می‌شوند. مدل مدیریت، ماژول‌ها، سررسید، قواعد عمومی و تنظیمات اعلان به حالت اولیه برمی‌گردند.",
  },
  history: {
    label: "سابقهٔ تغییرات",
    detail: "گزارش تغییرات مدیران و نسخه‌های قبلی اطلاعات حذف می‌شوند.",
  },
} as const;

export type ResetOption = keyof typeof resetOptions;
export const resetKeys = Object.keys(resetOptions) as ResetOption[];

export function requiredResetOptions(selected: ResetOption[]) {
  const required = new Set<ResetOption>();
  if (selected.includes("units")) {
    required.add("finance");
    required.add("occupants");
    required.add("meters");
  }
  if (selected.includes("categories")) required.add("finance");
  return required;
}

export function resetPhrase(name: string) {
  return `حذف ${name.trim()}`;
}
