/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as engine from "../engine.js";
import type * as hunts from "../hunts.js";
import type * as leads from "../leads.js";
import type * as lib_ai from "../lib/ai.js";
import type * as lib_niche from "../lib/niche.js";
import type * as lib_sources from "../lib/sources.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  engine: typeof engine;
  hunts: typeof hunts;
  leads: typeof leads;
  "lib/ai": typeof lib_ai;
  "lib/niche": typeof lib_niche;
  "lib/sources": typeof lib_sources;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
