"use client";

import { useState } from "react";
import { SelectField } from "./fields";

/** Product → plan dependent selects. */
export function PlanPicker({ products, plans, defaultProduct = "", defaultPlan = "", required = true }: {
  products: { id: string; name: string }[]; plans: { id: string; product_id: string; name: string }[]; defaultProduct?: string; defaultPlan?: string; required?: boolean;
}) {
  const [product, setProduct] = useState(defaultProduct);
  const list = plans.filter((p) => p.product_id === product);
  return (
    <>
      <SelectField name="product_id" label="المنتج / النظام" required={required} placeholder="اختر" value={product} onChange={(e) => setProduct(e.target.value)}
        options={products.map((p) => ({ value: p.id, label: p.name }))} />
      <SelectField key={product} name="plan_id" label="الباقة" placeholder={list.length ? "بدون باقة محددة" : "لا توجد باقات — سعر مخصص"} defaultValue={list.some((p) => p.id === defaultPlan) ? defaultPlan : ""}
        options={list.map((p) => ({ value: p.id, label: p.name }))} disabled={!list.length} />
    </>
  );
}
