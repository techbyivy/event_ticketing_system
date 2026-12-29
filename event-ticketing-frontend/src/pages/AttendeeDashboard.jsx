import { useState } from "react";

function AttendeeDashboard({ onBack }) {
  const [search, setSearch] = useState("");

  const events = [
    {
      id: 1,
      title: "Nairobi Music Festival",
      location: "Eldoret",
      date: "2027-06-15",
      price: 1500
    },
    {
      id: 2,
      title: "Tech Innovation Conference",
      location: "Nairobi",
      date: "2027-03-10",
      price: 2000
    },
    {
      id: 3,
      title: "Art and Culture Exhibition",
      location: "Mombasa",
      date: "2027-04-05",
      price: 900
    }
  ];

  const filteredEvents = events.filter((event) =>
    event.title.toLowerCase().includes(search.toLowerCase()) ||
    event.location.toLowerCase().includes(search.toLowerCase())
  );

  function handleBooking() {
    alert("Please log in and complete payment to book a ticket.");
  }

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <h2> EventHub</h2>

        <button onClick={onBack}>
          Back to Home
        </button>
      </header>

      <section className="dashboard-welcome">
        <h1>Welcome to Your Dashboard </h1>
        <p>Discover events and manage your tickets.</p>
      </section>

      <section className="dashboard-content">
        <h2>Explore Events</h2>

        <input
          type="search"
          placeholder="Search events or locations..."
          aria-label="Search events"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="event-container">
          {filteredEvents.length > 0 ? (
            filteredEvents.map((event) => (
              <div className="event-card" key={event.id}>
                <h3>{event.title}</h3>

                <p> {event.location}</p>
                <p> {event.date}</p>
                <p> KSh {event.price.toLocaleString()}</p>

                <button onClick={handleBooking}>
                  Book Ticket
                </button>
              </div>
            ))
          ) : (
            <p>No events found.</p>
          )}
        </div>
      </section>

      <section className="dashboard-content">
        <h2>My Tickets</h2>
        <p>
          Your purchased tickets will appear here
          after payment is confirmed.
        </p>
      </section>
    </main>
  );
}

export default AttendeeDashboard;