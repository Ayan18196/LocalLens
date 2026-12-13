import { useSearchParams } from "react-router-dom";
import { listExperiences } from "../api/experiences.js";
import ExperienceCard from "../components/ExperienceCard.jsx";
import FilterBar from "../components/FilterBar.jsx";
import Pagination from "../components/Pagination.jsx";
import { Empty, ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../hooks/useApi.js";

const PER_PAGE = 9;
const FILTER_KEYS = ["category", "date", "maxPrice", "language"];

export default function ExperienceList() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || ""]));
  const page = Math.max(1, Number(params.get("page")) || 1);

  const { data, error, loading, reload } = useApi(
    () => listExperiences({ ...filters, page, perPage: PER_PAGE }),
    [params.toString()],
  );

  const updateUrl = (next, nextPage = 1) => {
    const out = {};
    for (const k of FILTER_KEYS) if (next[k]) out[k] = next[k];
    if (nextPage > 1) out.page = String(nextPage);
    setParams(out);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Experiences in Baku</h1>
          <p>Tours, food, workshops and culture hosted by locals.</p>
        </div>
      </div>

      <FilterBar value={filters} onApply={(f) => updateUrl(f)} />

      {loading && <Loading label="Loading experiences…" />}
      {!loading && error && <ErrorMessage error={error} onRetry={reload} />}
      {!loading && data && data.items.length === 0 && (
        <Empty title="No experiences match these filters">
          <p>Try another date, a higher price or a different category.</p>
        </Empty>
      )}
      {!loading && data && data.items.length > 0 && (
        <>
          <p className="small muted" aria-live="polite">
            {data.total} experience{data.total === 1 ? "" : "s"} found
          </p>
          <div className="grid">
            {data.items.map((e) => <ExperienceCard key={e.id} experience={e} />)}
          </div>
          <Pagination page={data.page} perPage={data.perPage} total={data.total} onChange={(p) => updateUrl(filters, p)} />
        </>
      )}
    </>
  );
}