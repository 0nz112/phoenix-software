import { METHOD } from "@/lib/labels";
import { SelectField, TextField } from "./fields";

export function PaymentFields({ now }: { now: string }) {
  return (
    <>
      <SelectField name="method" label="طريقة الدفع" required options={METHOD} defaultValue="cash" />
      <TextField name="paid_at" label="تاريخ ووقت الدفع" type="datetime-local" defaultValue={now} max={now} />
      <TextField name="reference" label="رقم المرجع / الحوالة" dir="ltr" className="sm:col-span-2" />
    </>
  );
}
