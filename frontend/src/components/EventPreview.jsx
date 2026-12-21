import { CalendarDays, MapPin } from "lucide-react";
import "./preview.css";

// Pure visual components. Future pages can supply real event and reservation data.
export function EventCard({ event }) {
  return (
    <article className="performance">
      <img src={event.image} alt={event.alt} />
      <div>
        <p className="category">{event.category}</p>
        <h2>{event.title}</h2>
        <p>
          <CalendarDays />
          {event.date} · {event.time}
        </p>
        <p>
          <MapPin />
          {event.venue}
        </p>
        <strong>{event.price} per ticket</strong>
      </div>
    </article>
  );
}

export function AdmissionTicket({ event, booking }) {
  return (
    <article className="admission">
      <div className="ticket-body">
        <p className="category">ÉVENTRA · Sample admission</p>
        <h2>{event.title}</h2>
        <p>
          {event.date} · {event.time}
        </p>
        <p>{event.venue}</p>
        <p>
          {booking.quantity} tickets · {booking.total}
        </p>
      </div>
      <div className="stub">
        {booking.reference}
        <span>Preview only</span>
      </div>
    </article>
  );
}

export default function Preview() {
  const event = {
    image: "/orchestra.png",
    alt: "Orchestra on stage",
    category: "Classical",
    title: "Midnight Symphony",
    date: "24 Dec 2027",
    time: "7:30 pm",
    venue: "Pune",
    price: "₹2,499",
  };
  return (
    <main className="samples">
      <h1>Design samples</h1>
      <p>These examples are illustrative. No tickets have been issued.</p>
      <div className="samples-grid">
        <EventCard event={event} />
        <AdmissionTicket
          event={event}
          booking={{ reference: "EVT-8F92KD", quantity: 2, total: "₹4,998" }}
        />
      </div>
    </main>
  );
}
