import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

import { searchCities } from "../../api/client";
import type { KundliDetails } from "../profiles/profileStore";
import type { CalculateChartRequest, CityDto, LocaleCode } from "../../types/astro";

interface BirthDetailsFormProps {
  locale: LocaleCode;
  loading: boolean;
  error: string | null;
  onSubmit: (payload: CalculateChartRequest) => Promise<void>;
  onInputsChange?: () => void;
  initialDetails?: KundliDetails | null;
  onDetailsChange?: (details: KundliDetails | null) => void;
  submitLabel?: string;
  // Lets matching show a boy/girl-appropriate example name.
  namePlaceholder?: string;
}

export function BirthDetailsForm({
  locale,
  loading,
  error,
  onSubmit,
  onInputsChange,
  initialDetails,
  onDetailsChange,
  submitLabel,
  namePlaceholder,
}: BirthDetailsFormProps) {
  const { t } = useTranslation();

  const [name, setName] = useState(initialDetails?.name ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(initialDetails?.dateOfBirth ?? "");
  const [timeOfBirth, setTimeOfBirth] = useState(initialDetails?.timeOfBirth ?? "");
  const [placeQuery, setPlaceQuery] = useState(initialDetails?.placeOfBirth ?? "");
  const [latitude, setLatitude] = useState(initialDetails ? String(initialDetails.latitude) : "");
  const [longitude, setLongitude] = useState(initialDetails ? String(initialDetails.longitude) : "");

  const [showManualCoords, setShowManualCoords] = useState(false);
  const [suggestions, setSuggestions] = useState<CityDto[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchingCities, setSearchingCities] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [validationError, setValidationError] = useState<string | null>(null);
  // Coordinates are trusted only after a suggestion pick or manual entry.
  // Typing a new place clears them so a chart never uses the old city.
  const [placeConfirmed, setPlaceConfirmed] = useState(Boolean(initialDetails));
  const userTypedPlaceRef = useRef(false);
  const placeFieldRef = useRef<HTMLDivElement>(null);

  // Debounce city autocomplete by 250ms only when the user edits the place input.
  useEffect(() => {
    if (!userTypedPlaceRef.current) {
      return;
    }

    const trimmed = placeQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setDropdownOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingCities(true);
      try {
        const cities = await searchCities(trimmed, 8, controller.signal);
        setSuggestions(cities);
        setActiveIndex(cities.length > 0 ? 0 : -1);
        setDropdownOpen(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        setSearchingCities(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [placeQuery]);

  // Report complete, confirmed details so they can be saved as a profile.
  // Incomplete or unconfirmed input reports null and disables saving.
  useEffect(() => {
    const lat = Number.parseFloat(latitude);
    const lng = Number.parseFloat(longitude);
    const complete =
      placeConfirmed && name.trim() && dateOfBirth && timeOfBirth &&
      placeQuery.trim() && Number.isFinite(lat) && Number.isFinite(lng);
    onDetailsChange?.(
      complete
        ? {
            name: name.trim(),
            dateOfBirth,
            timeOfBirth,
            placeOfBirth: placeQuery.trim(),
            latitude: lat,
            longitude: lng,
          }
        : null
    );
  }, [name, dateOfBirth, timeOfBirth, placeQuery, latitude, longitude, placeConfirmed, onDetailsChange]);

  // Close suggestions on outside tap so they never cover other controls.
  // Suggestion rows use mousedown, so picking one still works first.
  useEffect(() => {
    if (!dropdownOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (!placeFieldRef.current?.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [dropdownOpen]);

  function selectCity(city: CityDto) {
    userTypedPlaceRef.current = false;
    const label = city.state
      ? `${city.name}, ${city.state}, ${city.countryCode}`
      : `${city.name}, ${city.countryCode}`;
    setPlaceQuery(label);
    setLatitude(city.latitude.toFixed(4));
    setLongitude(city.longitude.toFixed(4));
    setPlaceConfirmed(true);
    setValidationError(null);
    onInputsChange?.();
    setDropdownOpen(false);
    setActiveIndex(-1);
  }

  function handleCityKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setDropdownOpen(false);
      return;
    }
    if (!dropdownOpen || suggestions.length === 0) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      selectCity(suggestions[activeIndex]);
    }
  }

  // Manual coordinates count as confirmed once both values are in range.
  // This keeps the fallback usable when a city is missing from search.
  function handleManualCoord(nextLat: string, nextLng: string) {
    setLatitude(nextLat);
    setLongitude(nextLng);
    const lat = Number.parseFloat(nextLat);
    const lng = Number.parseFloat(nextLng);
    const valid =
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    setPlaceConfirmed(valid);
    if (valid) setValidationError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lat = Number.parseFloat(latitude);
    const lng = Number.parseFloat(longitude);

    if (!placeConfirmed) {
      setValidationError(t("form.cityUnconfirmed"));
      return;
    }

    if (
      !name.trim() ||
      !placeQuery.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setValidationError(t("form.validationError"));
      return;
    }

    setValidationError(null);
    await onSubmit({
      name: name.trim(),
      dateOfBirth,
      timeOfBirth,
      placeOfBirth: placeQuery.trim(),
      latitude: lat,
      longitude: lng,
      locale,
    });
  }

  const displayedError = validationError ?? error;

  return (
    <section className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-5 shadow-sm">
      <h1 className="text-lg font-semibold text-white">{t("form.heading")}</h1>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">
        {t("form.description")}
      </p>

      <form onSubmit={handleSubmit} onChange={onInputsChange} className="mt-5 space-y-4">
        <div>
          <label htmlFor="birth-name" className="block text-xs font-medium text-slate-300">
            {t("form.nameLabel")}
          </label>
          <input
            id="birth-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={namePlaceholder ?? t("form.namePlaceholder")}
            className="mt-1 w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="birth-date" className="block text-xs font-medium text-slate-300">
              {t("form.dateLabel")}
            </label>
            <input
              id="birth-date"
              type="date"
              required
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-white focus:border-gold-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="birth-time" className="block text-xs font-medium text-slate-300">
              {t("form.timeLabel")}
            </label>
            <input
              id="birth-time"
              type="time"
              required
              value={timeOfBirth}
              onChange={(e) => setTimeOfBirth(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-white focus:border-gold-400 focus:outline-none"
            />
          </div>
        </div>
        <p className="-mt-2 text-[11px] leading-snug text-slate-400">
          {t("form.timeHint")}
        </p>

        <div className="relative" ref={placeFieldRef}>
          <label htmlFor="birth-place" className="block text-xs font-medium text-slate-300">
            {t("form.cityLabel")}
          </label>
          <input
            id="birth-place"
            type="text"
            role="combobox"
            aria-expanded={dropdownOpen}
            aria-autocomplete="list"
            aria-controls="city-autocomplete-listbox"
            required
            value={placeQuery}
            onChange={(e) => {
              userTypedPlaceRef.current = true;
              setPlaceQuery(e.target.value);
              setPlaceConfirmed(false);
              setLatitude("");
              setLongitude("");
            }}
            onKeyDown={handleCityKeyDown}
            placeholder={t("form.cityPlaceholder")}
            className="mt-1 w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none"
          />

          {dropdownOpen && (
            <ul
              id="city-autocomplete-listbox"
              role="listbox"
              className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-cosmic-600 bg-cosmic-900 py-1 shadow-xl"
            >
              {searchingCities ? (
                <li className="px-3 py-2 text-xs text-slate-400">
                  {t("form.citySearching")}
                </li>
              ) : suggestions.length === 0 ? (
                <li className="px-3 py-2 text-xs text-slate-400">
                  {t("form.cityNoResults")}
                </li>
              ) : (
                suggestions.map((city, idx) => (
                  <li
                    key={`${city.name}-${city.latitude}-${city.longitude}`}
                    role="option"
                    aria-selected={idx === activeIndex}
                    onMouseDown={() => selectCity(city)}
                    className={`flex cursor-pointer items-center justify-between px-3 py-2 text-xs ${
                      idx === activeIndex
                        ? "bg-gold-500/20 text-gold-200"
                        : "text-slate-200 hover:bg-cosmic-800"
                    }`}
                  >
                    <span>
                      {city.name}
                      {city.state ? `, ${city.state}` : ""} ({city.countryCode})
                    </span>
                    <span className="text-[11px] tabular-nums text-slate-400">
                      {city.latitude.toFixed(2)}, {city.longitude.toFixed(2)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          )}
          {(placeConfirmed || placeQuery.trim()) && (
            <p
              className={`mt-1 text-[11px] leading-snug ${
                placeConfirmed ? "text-emerald-300/90" : "text-amber-300"
              }`}
            >
              {placeConfirmed
                ? t("form.cityConfirmed", { place: placeQuery })
                : t("form.cityUnconfirmed")}
            </p>
          )}
        </div>

        <div>
          <button
            type="button"
            onClick={() => { setDropdownOpen(false); setShowManualCoords((prev) => !prev); }}
            className="text-xs font-medium text-gold-300/90 underline-offset-2 hover:text-gold-200 hover:underline"
          >
            {t("form.manualCoordsToggle")}{latitude && longitude ? ` (${latitude}, ${longitude})` : ""}
          </button>

          {showManualCoords && (
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="birth-lat" className="block text-xs font-medium text-slate-400">
                  {t("form.latitudeLabel")}
                </label>
                <input
                  id="birth-lat"
                  type="number"
                  step="0.0001"
                  min="-90"
                  max="90"
                  required
                  value={latitude}
                  onChange={(e) => handleManualCoord(e.target.value, longitude)}
                  className="mt-1 w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-slate-200 focus:border-gold-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="birth-lng" className="block text-xs font-medium text-slate-400">
                  {t("form.longitudeLabel")}
                </label>
                <input
                  id="birth-lng"
                  type="number"
                  step="0.0001"
                  min="-180"
                  max="180"
                  required
                  value={longitude}
                  onChange={(e) => handleManualCoord(latitude, e.target.value)}
                  className="mt-1 w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-slate-200 focus:border-gold-400 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {displayedError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
          >
            {displayedError}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !placeConfirmed}
          className="w-full rounded-lg bg-gold-gradient px-4 py-2.5 text-sm font-bold text-cosmic-950 shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? t("form.submitting") : (submitLabel ?? t("form.submit"))}
        </button>
      </form>
    </section>
  );
}
