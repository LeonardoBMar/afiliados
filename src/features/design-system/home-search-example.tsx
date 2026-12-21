"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SubmitEvent } from "react";

export function HomeSearchExample() {
  const [query, setQuery] = useState("");

  function previewSearch(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = new FormData(event.currentTarget).get("q");
    if (typeof term === "string") setQuery(term.trim());
  }

  return (
    <form
      role="search"
      aria-label="Busca da Home"
      className="w-full max-w-2xl"
      onSubmit={previewSearch}
    >
      <div className="flex items-end gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm text-left inset-shadow-specular sm:p-gutter-md">
        <Input
          className="flex-1"
          label="Buscar peças e jogos"
          name="q"
          type="search"
          placeholder="Ex.: RTX 4060"
          required
          onInput={({ currentTarget }) => {
            const { value } = currentTarget;
            currentTarget.setCustomValidity(
              value && !value.trim() ? "Digite um termo para buscar." : "",
            );
            setQuery("");
          }}
        />
        <Button type="submit" className="shrink-0">
          <Search aria-hidden="true" size={16} />
          Buscar
        </Button>
      </div>
      <p
        role="status"
        className="mt-gutter-sm text-body-sm wrap-anywhere text-on-surface-variant empty:sr-only"
      >
        {query && `Busca simulada por “${query}”.`}
      </p>
    </form>
  );
}
