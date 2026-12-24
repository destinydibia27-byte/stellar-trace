"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const hash = String(new FormData(e.currentTarget).get("hash")).trim().toLowerCase();
        if (!/^[0-9a-f]{64}$/.test(hash)) {
          setError("A transaction hash is 64 characters, using 0–9 and a–f.");
          return;
        }
        setError("");
        router.push(`/tx/${hash}`);
      }}
    >
      <label htmlFor="hash" className="text-sm font-medium">Transaction hash</label>
      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
        <Input id="hash" name="hash" autoComplete="off" spellCheck={false} className="h-11 font-mono" aria-invalid={!!error} />
        <Button type="submit" className="h-11 px-6">Trace transaction</Button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  );
}
