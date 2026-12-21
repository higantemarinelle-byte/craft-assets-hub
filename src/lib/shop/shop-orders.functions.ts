// Craft Shop: checkout, placing an order, opening one, and sending payment
// details. All public (guests may buy); each one decides on the server
// whether the caller may use the shop and whether the order is theirs.

import { createServerFn } from "@tanstack/react-start";
import { checkoutSchema, orderAccessSchema, proofUploadSchema, submitPaymentSchema } from "./shop-order-rules";
import {
  createProofUpload,
  placeOrder,
  readMyShopOrders,
  readShopCheckout,
  readShopOrder,
  submitPayment,
} from "./shop-orders.server";

export const getShopCheckout = createServerFn({ method: "GET" }).handler(async () => readShopCheckout());

export const placeShopOrder = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => checkoutSchema.parse(raw))
  .handler(async ({ data }) => placeOrder(data));

export const lookupShopOrder = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => orderAccessSchema.parse(raw))
  .handler(async ({ data }) => readShopOrder(data.reference, data.email));

export const createShopProofUpload = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => proofUploadSchema.parse(raw))
  .handler(async ({ data }) => createProofUpload(data));

export const submitShopPayment = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => submitPaymentSchema.parse(raw))
  .handler(async ({ data }) => submitPayment(data));

export const listMyShopOrders = createServerFn({ method: "GET" }).handler(async () => readMyShopOrders());
