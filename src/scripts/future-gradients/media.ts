import { FINE_POINTER_QUERY, MOBILE_QUERY, REDUCED_MOTION_QUERY } from "./config";

export const mobileFormat = matchMedia(MOBILE_QUERY);
export const reducedMotion = matchMedia(REDUCED_MOTION_QUERY);
export const finePointer = matchMedia(FINE_POINTER_QUERY);
