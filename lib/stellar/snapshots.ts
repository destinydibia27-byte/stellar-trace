import type { RawTransaction } from "./decode";
import s1 from "../../data/snapshots/0c5d82c5e34bd2db13514e15f2aa3995c81c3948043dfe338006da218fc2f637.json";
import s2 from "../../data/snapshots/3305fa1fa95178f8792e9a5f2fd72763597437aa0daa484ae755e3b5cdc304b7.json";
import s3 from "../../data/snapshots/9b3f99864d761de40e1dab1e2c83320653e78409ff9a87c7112221ff34e72615.json";

// Real testnet RPC responses, bundled so they outlive RPC history.
export const snapshots: Record<string, RawTransaction> = {
  "0c5d82c5e34bd2db13514e15f2aa3995c81c3948043dfe338006da218fc2f637": s1,
  "3305fa1fa95178f8792e9a5f2fd72763597437aa0daa484ae755e3b5cdc304b7": s2,
  "9b3f99864d761de40e1dab1e2c83320653e78409ff9a87c7112221ff34e72615": s3,
};
