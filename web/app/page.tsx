// Placeholder until S-301. Shows the API contract works end to end with the mock.
import { getRoute } from "../lib/api";

export default async function Home() {
  const route = await getRoute();
  return (
    <main style={{ padding: 24 }}>
      <h1>Snowline</h1>
      <p>
        {route.verdict}: {route.reason}
      </p>
      <ul>
        {route.stretches.map((s) => (
          <li key={s.id}>
            {s.name}: {s.status}
          </li>
        ))}
      </ul>
    </main>
  );
}
