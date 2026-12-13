import { useCallback, useEffect, useRef, useState } from "react";


export function useApi(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  
  const run = useCallback(loader, deps);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await run();
      if (id === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === latest.current) setState({ data: null, error, loading: false });
    }
  }, [run]);

  useEffect(() => { reload(); }, [reload]);

  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}