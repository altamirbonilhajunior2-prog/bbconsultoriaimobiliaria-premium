"use client";

import { useEffect, useMemo, useState } from "react";
import { getNeighborhoods } from "../data/location/neighborhoods";
import { sortedNeighborhoods } from "../../lib/public-neighborhoods";

export function useSearchNeighborhoods(state: string, city: string) {
  const uf = state.trim().toUpperCase();
  const cityName = city.trim();
  const key = JSON.stringify([uf, cityName]);
  const [result, setResult] = useState<{ key: string; names: string[] }>();

  useEffect(() => {
    if (!uf || !cityName) return;
    const controller = new AbortController();
    async function load() {
      try {
        const query = new URLSearchParams({ estado: uf, cidade: cityName });
        const response = await fetch(`/api/search-neighborhoods?${query}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const names: unknown = await response.json();
        if (!controller.signal.aborted && Array.isArray(names) && names.every(name => typeof name === "string")) {
          setResult({ key, names });
        }
      } catch {
        // Mantém os bairros conhecidos se a consulta estiver indisponível.
      }
    }
    void load();
    return () => controller.abort();
  }, [uf, cityName, key]);

  return useMemo(() => sortedNeighborhoods([
    ...(uf === "SP" && cityName ? getNeighborhoods(cityName) : []),
    ...(result?.key === key ? result.names : []),
  ]), [uf, cityName, key, result]);
}
