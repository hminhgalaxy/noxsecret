import { init } from "./api.js";
export const startup = init().then(
  (data) => ({ data }),
  (error) => ({ error }),
);
