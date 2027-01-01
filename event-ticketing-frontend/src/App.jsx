import { useState } from "react";
import Login from "./pages/TempLogin.jsx";
import Signup from "./pages/TempSignup.jsx";
import AttendeeDashboard from "./pages/AttendeeDashboard.jsx";
import "./App.css";

function App() {
  const [page, setPage] = useState("home");
  if (page === "attendee") {
  return (
    <AttendeeDashboard
      onBack={() => setPage("home")}
    />
  );
}

  if (page === "Login") {
    return <Login onBack={() => setpage("home")} />;
  }

  if (page === "Signup") {
    return <Signup onBack={() => setpage("home")} />;
  }

  return (
    <div className="app">
      <header className="navbar">
        <h2> EventHub</h2>

        <nav>
          <a href="#home">Home</a>
          <a href="#events">Events</a>
          <a href="#about">About</a>
        </nav>

        <div className="nav-buttons">
          <button onClick={() => setpage("Login")}>
            Login
            </button>

            <button onClick={() => setpage("attendee")}>
              Explore Dashboard
            </button>

          <button onClick={() => setpage("Signup")}>
            Signup
          </button>
        </div>
      </header>

      <section className="hero" id="home">
        <h1>Discover Amazing Events</h1>

        <p>
          Find exciting events, book your tickets,
          and create unforgettable memories.
        </p>

        <button
          onClick={() =>
            document.getElementById("events")?.scrollIntoView({
              behavior: "smooth"
            })
          }
        >
          Explore Events
        </button>
      </section>

      <section className="events" id="events">
        <h2>Upcoming Events</h2>
        <p>Discover events happening near you.</p>

        <div className="event-container">
          {[
            [" Music Festival", "Eldoret", "1,500"],
            [" Tech Conference", "Nairobi", "2,000"],
            [" Art Exhibition", "Mombasa", "900"]
          ].map(([title, location, price]) => (
            <div className="event-card" key={title}>
              <h3>{title}</h3>
              <p>Location: {location}</p>
              <p>Price: KSh {price}</p>

              <button onClick={() => {
  if (localStorage.getItem("token")) setPage("attendee");
  else setPage("login");
}}> 
                Book Ticket
              </button>
            </div>
          ))}
        </div>
      </section>

      <footer id="about">
        <p>© 2026 EventHub. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default App;