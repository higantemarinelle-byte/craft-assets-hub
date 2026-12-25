// Craft Shop policies: delivery, exchanges, refunds and business details,
// all written by the owner in Shop settings. Nothing here is made up: an
// empty section is left out for the public and flagged to staff. While all of
// them are empty the page says so and points to a person.

import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Band, Wrap, btnGhost, btnPrimary, h1Class, h2Class, leadClass } from "@/components/site/events/ui";
import { ShopComingSoon, StaffPreviewNote } from "@/components/shop/ShopParts";
import { CONTACT } from "@/content/site";
import { POLICY_SECTIONS, businessRows, hasPolicies } from "@/lib/shop/shop-admin-rules";
import { shopPoliciesQuery, useShopViewer } from "@/lib/shop/shop.queries";

const toAdd = "rounded-lg border border-yellow bg-yellow/25 px-3 py-1.5 text-[15px] font-bold text-ink";

export function ShopPoliciesPage() {
  const viewer = useShopViewer();
  const { data } = useQuery(shopPoliciesQuery(viewer));
  if (!data || data.status === "hidden") return <ShopComingSoon />;

  const sections = POLICY_SECTIONS.map((s) => ({ ...s, text: data.policies[s.key] })).filter((s) => s.text || data.isStaff);
  const business = businessRows(data.business, data.isStaff);
  return (
    <Band>
      <Wrap>
        <div className="max-w-[760px]">
          {data.staffPreview && <StaffPreviewNote />}
          <h1 className={h1Class}>Delivery, exchanges and refunds</h1>
          {hasPolicies(data.policies) || data.isStaff ? (
            <p className={`${leadClass} mt-4`}>How Craft Shop orders are delivered, exchanged and refunded.</p>
          ) : (
            <>
              <p className={`${leadClass} mt-4`}>
                We're still writing this page. If you have a question about delivery, exchanges or refunds, please message us before you order.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={CONTACT.messengerUrl} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                  Message us on Messenger
                </a>
                <a href={`mailto:${CONTACT.email}`} className={btnGhost}>
                  Send an email
                </a>
              </div>
            </>
          )}

          {sections.map((s) => (
            <section key={s.key} className="mt-10" aria-labelledby={`policy-${s.key}`}>
              <h2 id={`policy-${s.key}`} className={h2Class}>
                {s.title}
              </h2>
              {s.text ? (
                <p className="mt-3 text-[17px] leading-relaxed whitespace-pre-line text-ink/80">{s.text}</p>
              ) : (
                <p className={`${toAdd} mt-3 max-w-fit`}>To add in Shop settings. Only staff see this note.</p>
              )}
            </section>
          ))}

          {business.length > 0 && (
            <section className="mt-10" aria-labelledby="policy-business">
              <h2 id="policy-business" className={h2Class}>
                Business details
              </h2>
              <dl className="mt-4 flex flex-col gap-3">
                {business.map((row) => (
                  <div key={row.label} className="grid gap-1 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-4">
                    <dt className="font-black text-ink">{row.label}</dt>
                    <dd className="text-[17px] whitespace-pre-line text-ink/80">
                      {row.toAdd ? <span className={toAdd}>To add. Only staff see this note.</span> : row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <div className="mt-10">
            <Link to="/shop" className={btnGhost}>
              Back to Craft Shop
            </Link>
          </div>
        </div>
      </Wrap>
    </Band>
  );
}
