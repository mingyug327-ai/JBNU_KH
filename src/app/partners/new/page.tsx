import { Suspense } from "react";
import { NewPartnerForm } from "./NewPartnerForm";

export default function NewPartner() {
  return (
    <Suspense>
      <NewPartnerForm />
    </Suspense>
  );
}
