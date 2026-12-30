const API_URL = import.meta.env.VITE_API_URL;
  import.meta.env.VITE_API_URL|| "http://localhost:5000";

export async function getEvents() {
  const response = await fetch(`${API_URL}/api/events`);

  if (!response.ok) {
    throw new Error("Failed to load events");
  }

  return response.json();
}