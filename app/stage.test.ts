import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "./stage.ts";

test("courier status text becomes the plugin's delivery stage", () => {
  const cases: [string, string, string][] = [
    ["Shipment Picked Up", "", "picked_up"],
    ["En-Route to Lahore warehouse", "Lahore", ""], // still the line haul, not out for delivery
    ["Arrived at Lahore Facility", "Lahore", "at_destination"],
    ["Arrived at Karachi Facility", "Lahore", ""], // a transit hub in another city
    ["Arrived at Station", "Lahore", "at_destination"], // no city named: the delivery end
    ["Waiting for Delivery", "", "at_destination"], // PostEx
    ["Out For Delivery", "", "out_for_delivery"],
    ["Enroute for Delivery", "", "out_for_delivery"],
    ["Consignee Not Available", "", "attempted"],
    ["Delivery Under Review", "", "attempted"], // PostEx, after an attempt
    ["Undelivered", "", "attempted"], // UCP's refused bucket, not matched by the detector
    ["Ready for Return", "", "undelivered"],
    ["Return In Transit", "", "undelivered"],
    ["Delivered", "", "delivered"],
    ["DELIVERED", "", "delivered"],
    ["Un-Delivered", "", "attempted"],
    ["Delivered to Shipper", "", "returned"], // a return, never a delivery
    ["Return To Shipper", "", "returned"],
    ["Order information received, pending at shipper's end.", "", ""],
    ["", "", ""],
  ];
  for (const [raw, city, stage] of cases) assert.equal(classify(raw, city), stage, raw);
});
