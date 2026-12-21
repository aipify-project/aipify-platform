import assert from "node:assert/strict";
import test from "node:test";
import {
  filterCspCustomerRows,
  filterCspLeadRows,
  parseCspCustomerRows,
  parseCspLeadRows,
  uniqueCspProductKeys,
} from "./partner-leads-customers";

test("lead and customer product filters keep unmatched rows out without inventing products", () => {
  const leads = parseCspLeadRows({
    leads: [
      { id: "l1", product_key: "kompis_web", sale_status: "earned" },
      { id: "l2", product_key: "kompis_bedrift" },
      { id: "l3" },
    ],
  });
  assert.deepEqual(uniqueCspProductKeys(leads), ["kompis_bedrift", "kompis_web"]);
  assert.equal(filterCspLeadRows(leads, { productKey: "kompis_web" }).length, 1);
  assert.equal(filterCspLeadRows(leads, { productKey: "all" }).length, 3);

  const customers = parseCspCustomerRows({
    customers: [
      { id: "c1", product_key: "kompis_web", status: "earned" },
      { id: "c2", product_key: "sales_partner", status: "paid" },
    ],
  });
  assert.equal(filterCspCustomerRows(customers, { productKey: "sales_partner" })[0]?.id, "c2");
  assert.equal(filterCspCustomerRows(customers, { productKey: "kompis_bedrift" }).length, 0);
});
