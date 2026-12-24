import { writeFileSync } from "node:fs";
import {
  Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc,
} from "@stellar/stellar-sdk";

const URL = "https://soroban-testnet.stellar.org";
const SUCCESS = "0c5d82c5e34bd2db13514e15f2aa3995c81c3948043dfe338006da218fc2f637";
const server = new rpc.Server(URL);
const key = Keypair.fromSecret(process.env.DEPLOYER_SECRET);
const contract = new Contract(process.env.COUNTER_ID);
const u32 = (n) => nativeToScVal(n, { type: "u32" });

async function build(op, sorobanData) {
  const account = await server.getAccount(key.publicKey());
  const b = new TransactionBuilder(account, {
    fee: "1000000", networkPassphrase: Networks.TESTNET,
  }).addOperation(op).setTimeout(120);
  if (sorobanData) b.setSorobanData(sorobanData);
  return b.build();
}

async function forceFail(goodOp, badOp) {
  const sim = await server.simulateTransaction(await build(goodOp));
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  const tx = await build(badOp, sim.transactionData.build());
  tx.sign(key);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING") throw new Error("Send: " + sent.status);
  await server.pollTransaction(sent.hash, { attempts: 30 });
  return sent.hash;
}

async function save(label, hash) {
  const res = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "getTransaction", params: { hash },
    }),
  });
  const { result } = await res.json();
  writeFileSync(`data/snapshots/${hash}.json`, JSON.stringify(result, null, 2));
  const diag = result.diagnosticEventsXdr ?? result.events?.diagnosticEventsXdr;
  console.log(label, result.status, "diagnostics:", diag?.length ?? 0, hash);
}

await save("success", SUCCESS);
await save("limit", await forceFail(
  contract.call("increment", u32(1)),
  contract.call("increment", u32(1000)),
));
await save("auth", await forceFail(
  contract.call("reset"),
  contract.call("reset"),
));
