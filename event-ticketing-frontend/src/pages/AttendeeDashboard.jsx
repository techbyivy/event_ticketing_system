import { useState, useEffect } from "react";

function AttendeeDashboard({ onBack }) {
  const [search, setSearch] = useState("");

const [events, setEvents] = useState([]);

useEffect(() => {
  fetch('http://localhost:5000/api/events')
    .then(res => res.json())
    .then(data => setEvents(data.map(e => ({
      id: e.id,
      title: e.title,
      location: e.venue,
      date: e.event_date ? e.event_date.slice(0, 10) : '',
      price: e.minPrice ?? 0,
      ticketTypeId: e.ticketTypeId,
      remaining: e.remaining ?? 0
    }))))
    .catch(err => console.log('API error', err));
}, []);

  const filteredEvents = events.filter((event) =>
    event.title.toLowerCase().includes(search.toLowerCase()) ||
    event.location.toLowerCase().includes(search.toLowerCase())
  );

 async function handleBooking(event) {
  const token = localStorage.getItem('token');
  if (!token) {
    alert('Please log in first!');
    return;
  }
  const phone = prompt('Enter your M-Pesa phone (e.g. 254712345678):');
  if (!phone) return;

  try {
    const res = await fetch('http://localhost:5000/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        ticketTypeId: event.ticketTypeId,
        quantity: 1,
        phone: phone
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Booking failed');
    alert(`Booked! Booking ID: ${data.booking?.id || data.bookingId || data.id} - Held for 10 mins, pay to confirm!`);
    handlePay(data.booking?.id);
  } catch (err) {
    alert(err.message);
  }
}

  const handlePay = async (bookingIdFromBooking) => {
  const bookingId = bookingIdFromBooking || Number(prompt("Enter Booking ID to pay (e.g. 7):"));
  if (!bookingId) return;
  const token = localStorage.getItem("token");
  const res = await fetch("http://localhost:5000/api/payments/mpesa/pay", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bookingId }),
  });
  const data = await res.json();
  if (!res.ok) return alert(data.error || "Payment failed");
  alert("REAL M-Pesa prompt sent! Check your phone and enter your PIN!");
};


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

                <button onClick={() => handleBooking(event)}>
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
        <button onClick={handlePay} style={{ background: "#16a34a", color: "white", padding: "10px 20px", borderRadius: "8px", border: "none", marginTop: "10px" }}>
  Pay with M-Pesa
</button>
        <p>
          Your purchased tickets will appear here
          after payment is confirmed.
        </p>
      </section>
    </main>
  );
}

export default AttendeeDashboard;