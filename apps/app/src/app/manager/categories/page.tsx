import {
  CategoryCard,
  CreateCategoryModal,
} from "@/components/finance/category-cards";
import { FieldHint } from "@/components/ui/field-hint";
import { listCategories } from "@/lib/actions/building";

export default async function CategoriesPage() {
  const categories = await listCategories();
  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>قواعد تقسیم هزینه</h1>
            <FieldHint title="نحوه تقسیم هزینه‌ها" label="قواعد تقسیم">
              هر دسته روش تقسیم مشخصی دارد: بر اساس نفرات (مثل آب)، مساوی بین
              واحدها (برق و آسانسور)، بر اساس متراژ، مبلغ ثابت یا خارج از شارژ.
              همچنین می‌توانید تعیین کنید هزینه بر عهده ساکن باشد یا مالک.
            </FieldHint>
          </div>
          <p>تنظیم روش تقسیم و تفکیک سهم مالک و ساکن برای هر دسته</p>
        </div>
        <CreateCategoryModal />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {categories.map((c) => (
          <CategoryCard
            key={c.id}
            category={{
              id: c.id,
              name: c.name,
              allocationMethod: c.allocationMethod,
              payerRole: c.payerRole ?? "resident",
              includeEmptyUnits: c.includeEmptyUnits,
              fixedMonthlyAmount: c.fixedMonthlyAmount,
              inflationPercent: c.inflationPercent,
            }}
          />
        ))}
      </div>
    </div>
  );
}
