"use client";

import AdvancedPropertyFilters from "./AdvancedPropertyFilters";
import { advancedFilterKeys, readAdvancedFilters, hasAdvancedFilters, advancedFilterError, clearBuildingFilters, type AdvancedFilters } from "../../lib/property-advanced-filters";
import { propertyUseLabels } from "../../lib/property-use";
import { normalizePropertyReference } from "../../lib/property-reference";

import { useRouter, useSearchParams } from "next/navigation";
import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useState,
} from "react";
import MultiSelectField from "./MultiSelectField";
import { trackWhatsAppClick } from "./whatsappTracking";
import { getCities } from "../data/location/cities";
import { useSearchNeighborhoods } from "./useSearchNeighborhoods";
import {
  propertyTypes,
  stateOptions,
  values,
} from "../data/searchOptions";
import type {
  HomeSearchState,
} from "./HomeSearchExperience";

type PropertyType = keyof typeof propertyTypes;

type PropertyPurpose =
  | "Venda"
  | "Locação"
  | "Venda e locação";

type PropertySearchProps = {
  compact?: boolean;
  showPurpose?: boolean;
  defaultPurpose?: PropertyPurpose;
  showCustomSearchCTA?: boolean;
  searchState?: HomeSearchState;
};

type DynamicCitiesByState = Record<string, string[]>;

const opportunityProfiles = [
  "Moradia",
  "Investimento",
  "Renda",
  "Valorização",
  "Lançamento",
] as const;

const customPropertyTypes = [
  "Casa",
  "Apartamento",
  "Prédio",
  "Pousada",
  "Hotel",
  "Terreno",
  "Comercial",
] as const;

const customValueRanges = [
  "Até R$ 500 mil",
  "De R$ 500 mil a R$ 1 milhão",
  "De R$ 1 milhão a R$ 2 milhões",
  "De R$ 2 milhões a R$ 3 milhões",
  "Acima de R$ 3 milhões",
  "Ainda não defini",
] as const;

const customObjectives = [
  "Moradia",
  "Investimento",
  "Renda",
  "Outro",
] as const;

const allPropertyTypesLabel = "Todos os tipos";
const allCategoriesLabel = "Todas as categorias";
const allNeighborhoodsLabel = "Todos os bairros";
const allDevelopmentsLabel = "Todos os empreendimentos";
const allBedroomsLabel = "Qualquer quantidade";
const allValuesLabel = "Qualquer valor";
const allProfilesLabel = "Todos os perfis";

const bedroomOptions = [
  { value: "1+", label: "1 ou mais" },
  { value: "2+", label: "2 ou mais" },
  { value: "3+", label: "3 ou mais" },
  { value: "4+", label: "04 ou mais" },
];

const ruralPropertyTypes = [
  "Chácara",
  "Fazenda",
  "Sítio",
  "Área Rural",
] as const;

const selectablePropertyTypes = [
  ...Object.keys(
    propertyTypes,
  ).filter(
    (type) =>
      type !== "Rural",
  ),
  ...ruralPropertyTypes,
];

function isRuralPropertyType(
  value: string,
): value is (typeof ruralPropertyTypes)[number] {
  return ruralPropertyTypes.some(
    (item) => item === value,
  );
}

function isPropertyType(
  value: string,
): value is PropertyType {
  return value in propertyTypes;
}

function isPropertyPurpose(
  value: string,
): value is PropertyPurpose {
  return (
    value === "Venda" ||
    value === "Locação" ||
    value === "Venda e locação"
  );
}

export default function PropertySearch({
  compact = false,
  showPurpose = true,
  defaultPurpose = "Venda",
  showCustomSearchCTA = false,
  searchState,
}: PropertySearchProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [advanced, setAdvanced] = useState(() => readAdvancedFilters(Object.fromEntries(advancedFilterKeys.map(key => [key, searchParams.getAll(key)]))));
  const [showMoreFilters, setShowMoreFilters] = useState(() => hasAdvancedFilters(readAdvancedFilters(Object.fromEntries(advancedFilterKeys.map(key => [key, searchParams.getAll(key)])))));
  useEffect(() => {
    const next = readAdvancedFilters(Object.fromEntries(advancedFilterKeys.map(key => [key, searchParams.getAll(key)])));
    setAdvanced(next);
    if (hasAdvancedFilters(next)) setShowMoreFilters(true);
  }, [searchParams]);
  const changeAdvanced = (key: keyof AdvancedFilters, value: string) => setAdvanced(current => ({ ...current, [key]: value }));
  const [reference, setReference] = useState(searchParams.get("referencia") || "");

  useEffect(() => {
    setReference(searchParams.get("referencia") || "");
  }, [searchParams]);

  const initialCategory =
    searchParams.get("categoria") ||
    allCategoriesLabel;

  const initialTypeValues =
    searchParams.getAll("tipo");

  const initialPropertyTypes =
    Array.from(
      new Set(
        initialTypeValues.flatMap(
          (item) => {
            if (item === "Rural") {
              if (
                isRuralPropertyType(
                  initialCategory,
                )
              ) {
                return [
                  initialCategory,
                ];
              }

              return [
                ...ruralPropertyTypes,
              ];
            }

            return isPropertyType(
              item,
            ) ||
              isRuralPropertyType(
                item,
              )
              ? [item]
              : [];
          },
        ),
      ),
    );

  const initialCategoryValue =
    initialPropertyTypes.length === 1 &&
    isPropertyType(
      initialPropertyTypes[0],
    ) &&
    initialPropertyTypes[0] !==
      "Rural"
      ? initialCategory
      : allCategoriesLabel;

  const initialPurpose =
    searchParams.get("finalidade") ||
    defaultPurpose;

  const [purpose, setPurpose] =
    useState<PropertyPurpose>(
      isPropertyPurpose(initialPurpose)
        ? initialPurpose
        : defaultPurpose,
    );

  const [
    opportunityProfile,
    setOpportunityProfile,
  ] = useState(
    searchParams.get("perfil") ||
      allProfilesLabel,
  );

  const [state, setState] = useState(
    searchParams.get("estado") ||
      stateOptions[0]?.value ||
      "SP",
  );

  const [city, setCity] = useState(
    searchParams.get("cidade") || "",
  );

  const [
    selectedNeighborhoods,
    setSelectedNeighborhoods,
  ] = useState<string[]>(
    searchParams
      .getAll("bairro")
      .filter(Boolean),
  );

  const [
    development,
    setDevelopment,
  ] = useState(
    searchParams.get("empreendimento") ||
      allDevelopmentsLabel,
  );

  const [
    selectedPropertyTypes,
    setSelectedPropertyTypes,
  ] = useState<string[]>(
    initialPropertyTypes,
  );

  const landOnly = selectedPropertyTypes.length > 0 && selectedPropertyTypes.every(type => type === "Terreno");
  const effectiveAdvanced = landOnly ? clearBuildingFilters(advanced) : advanced;
  const advancedFields = <AdvancedPropertyFilters value={effectiveAdvanced} onChange={changeAdvanced} landOnly={landOnly} />;

  const [propertyUse, setPropertyUse] = useState(searchParams.get("uso") || "");

  const [category, setCategory] =
    useState(
      initialCategoryValue,
    );

  const [bedroom, setBedroom] =
    useState(
      searchParams.get("dormitorios") ||
        allBedroomsLabel,
    );

  const [value, setValue] =
    useState(
      searchParams.get("valor") ||
        allValuesLabel,
    );

  const [
    isCustomSearchOpen,
    setIsCustomSearchOpen,
  ] = useState(false);

  const [
    dynamicCitiesByState,
    setDynamicCitiesByState,
  ] = useState<DynamicCitiesByState>({});

  const [
    developments,
    setDevelopments,
  ] = useState<string[]>([]);

  const cities = useMemo(() => {
    const baseCities = [
      ...getCities(
        state as "SP",
      ),
    ];

    const dynamicCities =
      dynamicCitiesByState[state] ?? [];

    return Array.from(
      new Set([
        ...baseCities,
        ...dynamicCities,
      ]),
    ).sort((a, b) =>
      a.localeCompare(
        b,
        "pt-BR",
      ),
    );
  }, [
    dynamicCitiesByState,
    state,
  ]);

  useEffect(() => {
    if (
      city === "" ||
      cities.length === 0 ||
      cities.includes(city)
    ) {
      return;
    }

    setCity("");

    setSelectedNeighborhoods(
      [],
    );

    setDevelopment(
      allDevelopmentsLabel,
    );
  }, [
    cities,
    city,
  ]);

  const neighborhoods = useSearchNeighborhoods(state, city);

  const singlePropertyType =
    selectedPropertyTypes.length === 1
      ? selectedPropertyTypes[0]
      : null;

  const categoryPropertyType =
    singlePropertyType &&
    isPropertyType(
      singlePropertyType,
    ) &&
    singlePropertyType !== "Rural"
      ? singlePropertyType
      : null;

  const categories =
    useMemo(() => {
      if (
        !categoryPropertyType
      ) {
        return [];
      }

      return [
        ...propertyTypes[
          categoryPropertyType
        ],
      ];
    }, [
      categoryPropertyType,
    ]);

  const canFilterCategory =
    selectedPropertyTypes.length === 1 &&
    categoryPropertyType !== null;

  useEffect(() => {
    let cancelled = false;

    if (
      !city ||
      selectedNeighborhoods.length ===
        0
    ) {
      setDevelopments([]);
      return;
    }

    async function loadDevelopments() {
      try {
        const query =
          new URLSearchParams({
            estado: state,
            cidade: city,
          });

        for (
          const neighborhood of
          selectedNeighborhoods
        ) {
          query.append(
            "bairro",
            neighborhood,
          );
        }

        const response = await fetch(
          `/api/search-developments?${query.toString()}`,
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          if (!cancelled) {
            setDevelopments([]);
          }

          return;
        }

        const data =
          (await response.json()) as
            string[];

        if (!cancelled) {
          setDevelopments(data);
        }
      } catch {
        if (!cancelled) {
          setDevelopments([]);
        }
      }
    }

    void loadDevelopments();

    return () => {
      cancelled = true;
    };
  }, [
    state,
    city,
    selectedNeighborhoods,
  ]);

  const shouldShowBedrooms =
    selectedPropertyTypes.length ===
      0 ||
    selectedPropertyTypes.some(
      (item) =>
        item === "Casa" ||
        item === "Apartamento" || isRuralPropertyType(item) || item === "Pousada" || item === "Hotel",
    );

  useEffect(() => {
    let cancelled = false;

    async function loadDynamicCities() {
      try {
        const response = await fetch(
          "/api/search-cities",
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          return;
        }

        const data =
          (await response.json()) as
            DynamicCitiesByState;

        if (!cancelled) {
          setDynamicCitiesByState(
            data,
          );
        }
      } catch {
        // Mantém cities.ts como fallback.
      }
    }

    loadDynamicCities();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const purposeFromUrl =
      searchParams.get(
        "finalidade",
      );

    if (
      purposeFromUrl &&
      isPropertyPurpose(
        purposeFromUrl,
      )
    ) {
      setPurpose(
        purposeFromUrl,
      );

      return;
    }

    if (!showPurpose) {
      setPurpose(
        defaultPurpose,
      );
    }
  }, [
    defaultPurpose,
    showPurpose,
    searchParams,
  ]);

  useEffect(() => {
    if (!searchState) {
      return;
    }

    if (
      searchState.propertyType ===
      "Cobertura"
    ) {
      setSelectedPropertyTypes(
        ["Apartamento"],
      );

      setCategory(
        "Cobertura",
      );
    } else if (
      searchState.propertyType === "Chácara" ||
      searchState.propertyType === "Fazenda" ||
      searchState.propertyType === "Sítio" ||
      searchState.propertyType === "Área Rural"
    ) {
      setSelectedPropertyTypes(
        [
          searchState.propertyType,
        ],
      );

      setCategory(
        allCategoriesLabel,
      );
    } else if (
      searchState.propertyType ===
      allPropertyTypesLabel
    ) {
      setSelectedPropertyTypes(
        [],
      );

      setCategory(
        allCategoriesLabel,
      );
    } else if (
      isPropertyType(
        searchState.propertyType,
      )
    ) {
      setSelectedPropertyTypes(
        [
          searchState.propertyType,
        ],
      );

      setCategory(
        allCategoriesLabel,
      );
    }

    if (
      !searchState.location ||
      searchState.location ===
        "São José dos Campos"
    ) {
      setSelectedNeighborhoods(
        [],
      );
    } else {
      setSelectedNeighborhoods(
        [
          searchState.location,
        ],
      );
    }

    setDevelopment(
      allDevelopmentsLabel,
    );

    setValue(
      searchState.priceRange,
    );
  }, [searchState]);

  useEffect(() => {
    if (
      !shouldShowBedrooms
    ) {
      setBedroom(
        allBedroomsLabel,
      );
    }
  }, [
    shouldShowBedrooms,
  ]);

  useEffect(() => {
    if (
      !isCustomSearchOpen
    ) {
      return;
    }

    function handleEscape(
      event: KeyboardEvent,
    ) {
      if (
        event.key ===
        "Escape"
      ) {
        setIsCustomSearchOpen(
          false,
        );
      }
    }

    document.addEventListener(
      "keydown",
      handleEscape,
    );

    document.body.style.overflow =
      "hidden";

    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape,
      );

      document.body.style.overflow =
        "";
    };
  }, [
    isCustomSearchOpen,
  ]);

  function handleStateChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedState =
      event.target.value;

    const baseCities = [
      ...getCities(
        selectedState as "SP",
      ),
    ];

    const dynamicCities =
      dynamicCitiesByState[
        selectedState
      ] ?? [];

    const nextCities =
      Array.from(
        new Set([
          ...baseCities,
          ...dynamicCities,
        ]),
      ).sort((a, b) =>
        a.localeCompare(
          b,
          "pt-BR",
        ),
      );

    setState(
      selectedState,
    );

    setCity("");

    setSelectedNeighborhoods(
      [],
    );

    setDevelopment(
      allDevelopmentsLabel,
    );
  }

  function handleCityChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    setCity(
      event.target.value,
    );

    setSelectedNeighborhoods(
      [],
    );

    setDevelopment(
      allDevelopmentsLabel,
    );
  }

  function toggleNeighborhood(
    item: string,
  ) {
    setSelectedNeighborhoods(
      (current) =>
        current.includes(item)
          ? current.filter(
              (value) =>
                value !== item,
            )
          : [...current, item],
    );

    setDevelopment(
      allDevelopmentsLabel,
    );
  }

  function clearNeighborhoods() {
    setSelectedNeighborhoods(
      [],
    );

    setDevelopment(
      allDevelopmentsLabel,
    );
  }

  function togglePropertyType(
    item: string,
  ) {
    setSelectedPropertyTypes(
      (current) =>
        current.includes(item)
          ? current.filter(
              (value) =>
                value !== item,
            )
          : [...current, item],
    );

    setCategory(
      allCategoriesLabel,
    );
  }

  function clearPropertyTypes() {
    setSelectedPropertyTypes(
      [],
    );

    setCategory(
      allCategoriesLabel,
    );
  }

  function handlePurposeChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedPurpose =
      event.target.value;

    if (
      isPropertyPurpose(
        selectedPurpose,
      )
    ) {
      setPurpose(
        selectedPurpose,
      );
    }
  }

  function handleSearch() {
    const normalizedReference = normalizePropertyReference(reference);
    if (normalizedReference) {
      router.push(`/buscar?${new URLSearchParams({ referencia: normalizedReference })}`);
      return;
    }

    if (advancedFilterError(effectiveAdvanced)) { setShowMoreFilters(true); return; }
    const params =
      new URLSearchParams();
    for (const key of advancedFilterKeys) if (effectiveAdvanced[key]) params.set(key, effectiveAdvanced[key]);

    if (propertyUse) params.set("uso", propertyUse);

    const effectivePurpose =
      showPurpose
        ? purpose
        : defaultPurpose;

    params.set(
      "finalidade",
      effectivePurpose,
    );

    params.set(
      "estado",
      state,
    );

    if (city) {
      params.set(
        "cidade",
        city,
      );
    }

    if (
      opportunityProfile !==
      allProfilesLabel
    ) {
      params.set(
        "perfil",
        opportunityProfile,
      );
    }

    for (
      const neighborhood of
      selectedNeighborhoods
    ) {
      params.append(
        "bairro",
        neighborhood,
      );
    }

    if (
      development !==
      allDevelopmentsLabel
    ) {
      params.set(
        "empreendimento",
        development,
      );
    }

    for (
      const propertyType of
      selectedPropertyTypes
    ) {
      params.append(
        "tipo",
        propertyType,
      );
    }

    if (
      canFilterCategory &&
      category !==
        allCategoriesLabel
    ) {
      params.set(
        "categoria",
        category,
      );
    }

    if (
      shouldShowBedrooms &&
      bedroom !==
        allBedroomsLabel
    ) {
      params.set(
        "dormitorios",
        bedroom,
      );
    }

    if (
      value !==
      allValuesLabel
    ) {
      params.set(
        "valor",
        value,
      );
    }

    const destination =
      effectivePurpose ===
      "Locação"
        ? "/alugar"
        : "/comprar";

    router.push(
      `${destination}?${params.toString()}`,
    );
  }

  function handleCustomSearchSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const formData =
      new FormData(
        event.currentTarget,
      );

    const customType =
      String(
        formData.get(
          "customType",
        ) || "",
      );

    const customRegion =
      String(
        formData.get(
          "customRegion",
        ) || "",
      );

    const customValue =
      String(
        formData.get(
          "customValue",
        ) || "",
      );

    const customObjective =
      String(
        formData.get(
          "customObjective",
        ) || "",
      );

    const customDetails =
      String(
        formData.get(
          "customDetails",
        ) || "",
      ).trim();

    const message = [
      "Olá, gostaria que a B&B me ajudasse a encontrar um imóvel.",
      "",
      `Tipo de imóvel: ${customType}`,
      `Bairro ou região: ${customRegion}`,
      `Faixa de valor: ${customValue}`,
      `Objetivo: ${customObjective}`,
      "",
      "Detalhes adicionais:",
      customDetails ||
        "Não informado.",
    ].join("\n");

    const whatsappUrl =
      `https://wa.me/5512978140636?text=${encodeURIComponent(
        message,
      )}`;

    trackWhatsAppClick();
    window.open(
      whatsappUrl,
      "_blank",
      "noopener,noreferrer",
    );
  }

  const purposeField = (<>{showPurpose && (
              <label className="flex min-w-0 flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  Finalidade
                </span>

                <select
                  value={
                    purpose
                  }
                  onChange={
                    handlePurposeChange
                  }
                  className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
                >
                  <option value="Venda">
                    Venda
                  </option>

                  <option value="Locação">
                    Locação
                  </option>

                  <option value="Venda e locação">
                    Venda e locação
                  </option>
                </select>
              </label>
            )}</>);

  const profileField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                Perfil da oportunidade
              </span>

              <select
                value={
                  opportunityProfile
                }
                onChange={(event) =>
                  setOpportunityProfile(
                    event.target.value,
                  )
                }
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
              >
                <option
                  value={
                    allProfilesLabel
                  }
                >
                  {
                    allProfilesLabel
                  }
                </option>

                {opportunityProfiles.map(
                  (profile) => (
                    <option
                      key={profile}
                      value={profile}
                    >
                      {profile}
                    </option>
                  ),
                )}
              </select>
            </label></>);

  const stateField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                Estado
              </span>

              <select
                value={state}
                onChange={
                  handleStateChange
                }
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
              >
                {stateOptions.map(
                  (item) => (
                    <option
                      key={
                        item.value
                      }
                      value={
                        item.value
                      }
                    >
                      {
                        item.label
                      }
                    </option>
                  ),
                )}
              </select>
            </label></>);

  const cityField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                Cidade
              </span>

              <select
                value={city}
                onChange={
                  handleCityChange
                }
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
              >
                <option value="">
                  Todas as cidades
                </option>

                {cities.map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  ),
                )}
              </select>
            </label></>);

  const neighborhoodField = (<><MultiSelectField
              label="Bairro"
              options={
                neighborhoods
              }
              selected={
                selectedNeighborhoods
              }
              allLabel={
                allNeighborhoodsLabel
              }
              onToggle={
                toggleNeighborhood
              }
              onClear={
                clearNeighborhoods
              }
              disabled={!city}
              disabledLabel="Selecione a cidade primeiro"
            /></>);

  const developmentField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                Condomínio ou edifício
              </span>

              <select
                value={
                  development
                }
                onChange={(event) =>
                  setDevelopment(
                    event.target.value,
                  )
                }
                disabled={
                  selectedNeighborhoods.length ===
                  0
                }
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500 disabled:cursor-not-allowed disabled:text-zinc-600"
              >
                <option
                  value={
                    allDevelopmentsLabel
                  }
                >
                  {selectedNeighborhoods.length ===
                  0
                    ? "Selecione ao menos um bairro primeiro"
                    : allDevelopmentsLabel}
                </option>

                {developments.map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  ),
                )}
              </select>
            </label></>);

  const useField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">Uso</span>
              <select
                value={propertyUse}
                onChange={(event) => setPropertyUse(event.target.value)}
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
              >
                <option value="">Todos os usos</option>
                {Object.entries(propertyUseLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label></>);

  const typeField = (<><MultiSelectField
              label="Tipo de imóvel"
              options={
                selectablePropertyTypes
              }
              selected={
                selectedPropertyTypes
              }
              allLabel={
                allPropertyTypesLabel
              }
              onToggle={
                togglePropertyType
              }
              onClear={
                clearPropertyTypes
              }
            /></>);

  const categoryField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                Categoria
              </span>

              <select
                value={
                  category
                }
                onChange={(event) =>
                  setCategory(
                    event.target.value,
                  )
                }
                disabled={
                  !canFilterCategory
                }
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500 disabled:cursor-not-allowed disabled:text-zinc-600"
              >
                {!canFilterCategory ? (
                  <option
                    value={
                      allCategoriesLabel
                    }
                  >
                    {selectedPropertyTypes.length >
                    1
                      ? "Selecione um único tipo"
                      : selectedPropertyTypes.length ===
                            1 &&
                          isRuralPropertyType(
                            selectedPropertyTypes[0],
                          )
                        ? "Categoria definida pelo tipo"
                        : "Selecione o tipo primeiro"}
                  </option>
                ) : (
                  <>
                    <option
                      value={
                        allCategoriesLabel
                      }
                    >
                      {
                        allCategoriesLabel
                      }
                    </option>

                    {categories.map(
                      (item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {item}
                        </option>
                      ),
                    )}
                  </>
                )}
              </select>
            </label></>);

  const bedroomsField = (<>{shouldShowBedrooms && (
              <label className="flex min-w-0 flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  Dormitórios
                </span>

                <select
                  value={
                    bedroom
                  }
                  onChange={(event) =>
                    setBedroom(
                      event.target.value,
                    )
                  }
                  className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
                >
                  <option
                    value={
                      allBedroomsLabel
                    }
                  >
                    {
                      allBedroomsLabel
                    }
                  </option>

                  {/^\d+$/.test(bedroom) && <option value={bedroom}>{bedroom} dormitórios (exatos)</option>}
                  {bedroomOptions.map(
                    (item) => (
                      <option
                        key={
                          item.value
                        }
                        value={
                          item.value
                        }
                      >
                        {
                          item.label
                        }
                      </option>
                    ),
                  )}
                </select>
              </label>
            )}</>);

  const valueField = (<><label className="flex min-w-0 flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                Valor
              </span>

              <select
                value={value}
                onChange={(event) =>
                  setValue(
                    event.target.value,
                  )
                }
                className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
              >
                <option
                  value={
                    allValuesLabel
                  }
                >
                  {
                    allValuesLabel
                  }
                </option>

                {values
                  .filter(
                    (item) =>
                      item !==
                      "Todos os valores",
                  )
                  .map(
                    (item) => (
                      <option
                        key={item}
                        value={item}
                      >
                        {item}
                      </option>
                    ),
                  )}
              </select>
            </label></>);

  const referenceField = (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
        Código / referência do imóvel
      </span>
      <input
        type="text"
        name="referencia"
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            handleSearch();
          }
        }}
        placeholder="Ex.: BBA109"
        maxLength={60}
        autoCapitalize="characters"
        spellCheck={false}
        aria-describedby="property-reference-hint"
        className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none placeholder:text-zinc-500 transition focus:border-amber-500"
      />
      <span id="property-reference-hint" className="text-xs leading-5 text-zinc-400">
        Com a referência, buscamos diretamente o imóvel, independentemente dos outros filtros.
      </span>
    </label>
  );

  if (compact) {
    return (
      <section aria-label="Pesquisar imóveis" className="border-b border-white/10 bg-black">
        <form onSubmit={(event) => { event.preventDefault(); handleSearch(); }} className="mx-auto max-w-[1720px] px-5 py-5 sm:px-6 lg:px-8 xl:px-10">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_1.5fr_1.5fr_auto] md:items-end">
            {purposeField}
            {typeField}
            <div className="col-span-2 min-w-0 md:col-span-1">{cityField}</div>
            <button type="submit" className="col-span-2 min-h-12 bg-[#ddb461] px-6 text-xs font-bold uppercase tracking-[0.12em] text-black transition hover:bg-[#edc876] md:col-span-1 md:min-h-14">Buscar imóveis</button>
          </div>
          <button type="button" aria-expanded={showMoreFilters} aria-controls="home-more-filters" onClick={() => setShowMoreFilters(!showMoreFilters)} className="mt-2 min-h-11 text-sm font-semibold text-amber-400 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-amber-400">
            {showMoreFilters ? 'Menos filtros −' : 'Mais filtros +'}
          </button>
          <div id="home-more-filters" className={showMoreFilters ? 'mt-3 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2 lg:grid-cols-4' : 'hidden'}>
            {referenceField}
            {stateField}
            {neighborhoodField}
            {developmentField}
            {profileField}
            {useField}
            {categoryField}
            {bedroomsField}
            {valueField}
            <div className="sm:col-span-2 lg:col-span-4">{advancedFields}</div>
            <button type="submit" className="min-h-12 bg-[#ddb461] px-6 text-xs font-bold uppercase tracking-[0.12em] text-black transition hover:bg-[#edc876] sm:col-span-2 lg:col-span-4">Buscar com estes filtros</button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <>
      <section className="border-b border-white/10 bg-black">
        <div className="mx-auto max-w-[1720px] px-6 py-8 lg:px-10 xl:px-12">
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            {referenceField}
            {purposeField}
            {profileField}
            {stateField}
            {cityField}
            {neighborhoodField}
            {developmentField}
            {useField}
            {typeField}
            {categoryField}
            {bedroomsField}
            {valueField}

            <div className="md:col-span-2 xl:col-span-3 2xl:col-span-5">
              <button type="button" aria-expanded={showMoreFilters} aria-controls="search-more-filters" onClick={() => setShowMoreFilters(!showMoreFilters)} className="min-h-11 text-sm font-semibold text-amber-400">{showMoreFilters ? "Menos filtros −" : "Mais filtros +"}</button>
              <div id="search-more-filters" hidden={!showMoreFilters} className="border-t border-white/10 pt-5">{advancedFields}</div>
            </div>
            {showCustomSearchCTA ? (
              <div className="grid gap-5 md:col-span-2 xl:col-span-3 xl:grid-cols-2 2xl:col-span-5">
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={
                      handleSearch
                    }
                    className="min-h-14 w-full bg-amber-500 px-7 text-sm font-bold uppercase tracking-[0.16em] text-black transition hover:bg-amber-400"
                  >
                    Buscar imóveis
                  </button>
                </div>

                <div className="border border-amber-500/30 bg-[#0a0a0a] p-5 sm:p-6">
                  <p className="font-serif text-xl font-normal text-white sm:text-2xl">
                    Não encontrou o imóvel que procura?
                  </p>

                  <p className="mt-1 font-serif text-xl font-normal text-amber-400 sm:text-2xl">
                    Nós encontramos para você.
                  </p>

                  <p className="mt-3 text-sm leading-6 text-zinc-400">
                    Conte o que busca e a B&amp;B faz a curadoria das
                    melhores oportunidades.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      setIsCustomSearchOpen(
                        true,
                      )
                    }
                    className="mt-5 min-h-12 w-full border border-amber-500 px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400 transition hover:bg-amber-500 hover:text-black"
                  >
                    Encontrar meu imóvel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={
                  handleSearch
                }
                className="min-h-14 bg-amber-500 px-7 text-sm font-bold uppercase tracking-[0.16em] text-black transition hover:bg-amber-400 md:self-end"
              >
                Buscar imóveis
              </button>
            )}
          </div>
        </div>
      </section>

      {isCustomSearchOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/85 px-4 py-6 backdrop-blur-sm sm:px-6 sm:py-10"
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-search-title"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setIsCustomSearchOpen(
                false,
              );
            }
          }}
        >
          <div className="my-auto w-full max-w-3xl border border-amber-500/30 bg-[#080808] shadow-2xl">
            <div className="flex items-start justify-between gap-6 border-b border-white/10 p-6 sm:p-8">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400">
                  Busca personalizada B&amp;B
                </p>

                <h2
                  id="custom-search-title"
                  className="mt-3 font-serif text-3xl font-normal text-white sm:text-4xl"
                >
                  Conte o que você procura.
                </h2>

                <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400">
                  Responda algumas perguntas rápidas e nossa equipe recebe
                  sua busca pelo WhatsApp.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setIsCustomSearchOpen(
                    false,
                  )
                }
                aria-label="Fechar questionário"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 text-xl text-zinc-400 transition hover:border-amber-500 hover:text-amber-400"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                handleCustomSearchSubmit
              }
              className="p-6 sm:p-8"
            >
              <div className="grid gap-6 md:grid-cols-2">
                <label className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                    1. Qual tipo de imóvel você procura?
                  </span>

                  <select
                    name="customType"
                    required
                    defaultValue=""
                    className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
                  >
                    <option
                      value=""
                      disabled
                    >
                      Selecione
                    </option>

                    {customPropertyTypes.map(
                      (item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {item}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                    2. Em qual bairro ou região?
                  </span>

                  <input
                    type="text"
                    name="customRegion"
                    required
                    placeholder="Ex.: Urbanova, Aquarius..."
                    className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none placeholder:text-zinc-600 transition focus:border-amber-500"
                  />
                </label>

                <label className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                    3. Qual faixa de valor?
                  </span>

                  <select
                    name="customValue"
                    required
                    defaultValue=""
                    className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
                  >
                    <option
                      value=""
                      disabled
                    >
                      Selecione
                    </option>

                    {customValueRanges.map(
                      (item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {item}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                    4. Qual é o seu objetivo?
                  </span>

                  <select
                    name="customObjective"
                    required
                    defaultValue=""
                    className="h-14 w-full border border-white/10 bg-[#111111] px-4 text-sm text-white outline-none transition focus:border-amber-500"
                  >
                    <option
                      value=""
                      disabled
                    >
                      Selecione
                    </option>

                    {customObjectives.map(
                      (item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {item}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>

              <label className="mt-6 flex flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  Conte um pouco mais sobre o imóvel que procura
                </span>

                <textarea
                  name="customDetails"
                  rows={5}
                  placeholder="Metragem, dormitórios, condomínio específico, prazo, preferências etc."
                  className="w-full resize-y border border-white/10 bg-[#111111] px-4 py-4 text-sm leading-6 text-white outline-none placeholder:text-zinc-600 transition focus:border-amber-500"
                />
              </label>

              <button
                type="submit"
                className="mt-7 min-h-14 w-full bg-amber-500 px-7 text-xs font-bold uppercase tracking-[0.16em] text-black transition hover:bg-amber-400"
              >
                Enviar minha busca para a B&amp;B
              </button>

              <p className="mt-4 text-center text-[10px] leading-5 text-zinc-500">
                Suas respostas serão enviadas para o WhatsApp da B&amp;B
                Consultoria Imobiliária.
              </p>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
