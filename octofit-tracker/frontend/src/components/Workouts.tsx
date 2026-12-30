import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Workout = { title: string; reason: string; focus?: string; minutes?: number; difficulty?: string };
type WorkoutResponse = { suggestions: Workout[] };
const suggestionUserEmail = 'mona@example.com';

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Workout[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getJson<WorkoutResponse>(`/api/workouts/suggestions/${encodeURIComponent(suggestionUserEmail)}`)
      .then(({ suggestions: result }) => {
        if (active) setSuggestions(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unknown error');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        {error ? (
          <p role="alert">Unable to load workout suggestions: {error}</p>
        ) : suggestions === null ? (
          <p role="status">Loading workout suggestions...</p>
        ) : suggestions.length === 0 ? (
          <p role="status">No workout suggestions yet.</p>
        ) : (
          <ul className="list-group">
            {suggestions.map((workout) => (
              <li className="list-group-item" key={workout.title}>
                <strong>{workout.title}</strong>
                {workout.focus ? ` — ${workout.focus}` : ''}
                {workout.minutes === undefined ? '' : ` — ${workout.minutes} minutes`}
                {workout.difficulty ? ` — ${workout.difficulty}` : ''}
                <p className="mb-0">{workout.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
