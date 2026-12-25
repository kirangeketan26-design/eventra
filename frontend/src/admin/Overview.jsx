import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  Plus,
  RefreshCw,
  Ticket,
  UsersRound,
} from "lucide-react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useAccount } from "../context/Account";
import { money, useResource, when } from "../services/catalogue";
import { Photo } from "../components/Catalogue";
import { Pending, Progress, Status, stamp } from "./Records";

const formatCount = (value) => Number(value).toLocaleString("en-IN");
const shortDate = (date, period) =>
  new Date(date + "T12:00:00+05:30").toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    ...(period === "6m"
      ? { month: "short" }
      : { day: "numeric", month: "short" }),
  });

function Metric({ title, value, caption, Icon, href, featured }) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      className={"metric" + (featured ? " featured" : "")}
    >
      <Link to={href}>
        <div className="metric-top">
          <Icon />
          <ArrowUpRight />
        </div>
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{caption}</small>
      </Link>
    </motion.div>
  );
}

function Trend({ data, period, setPeriod }) {
  const reduced = useReducedMotion();
  return (
    <section className="panel trend-panel">
      <div className="panel-title">
        <div>
          <h2>Booking activity</h2>
          <p>Orders created over time · IST</p>
        </div>
        <select
          aria-label="Reporting period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="6m">Last 6 months</option>
        </select>
      </div>
      <div className="chart-legend">
        <i /> All bookings <i /> Currently confirmed
      </div>
      <div
        className="chart"
        role="img"
        aria-label={
          "Booking trend, " +
          data.reduce((sum, row) => sum + row.count, 0) +
          " total orders in this period"
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
          >
            <defs>
              <linearGradient id="booking-shade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7d3b51" stopOpacity=".24" />
                <stop offset="100%" stopColor="#7d3b51" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="#eae2da"
              strokeDasharray="4 5"
            />
            <XAxis
              dataKey="date"
              tickFormatter={(date) => shortDate(date, period)}
              minTickGap={27}
              tickLine={false}
              axisLine={false}
              fontSize={11}
              stroke="#776e67"
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              fontSize={11}
              stroke="#776e67"
              domain={[0, "auto"]}
            />
            <Tooltip
              labelFormatter={(date) => shortDate(date, period)}
              contentStyle={{
                border: "1px solid #e5dcd2",
                borderRadius: 10,
                boxShadow: "0 8px 25px #33231d12",
              }}
            />
            <Area
              type="monotone"
              dataKey="count"
              name="All bookings"
              stroke="#7d3b51"
              strokeWidth={2.4}
              fill="url(#booking-shade)"
              isAnimationActive={!reduced}
              animationDuration={850}
            />
            <Area
              type="monotone"
              dataKey="confirmed"
              name="Confirmed"
              stroke="#aa8654"
              strokeWidth={1.6}
              strokeDasharray="5 4"
              fill="none"
              isAnimationActive={!reduced}
              animationDuration={850}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Breakdown({ stats }) {
  const reduced = useReducedMotion();
  const values = [
    { name: "Confirmed", value: stats.confirmed, color: "#73384b" },
    { name: "Cancelled", value: stats.cancelled, color: "#c5a575" },
  ];
  return (
    <section className="panel breakdown">
      <div className="panel-title">
        <div>
          <h2>Booking status</h2>
          <p>All-time distribution</p>
        </div>
        <Link
          to="/admin/bookings"
          className="icon-link"
          aria-label="View bookings"
        >
          <ArrowUpRight />
        </Link>
      </div>
      <div className="donut-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={
                stats.bookings
                  ? values
                  : [{ name: "No bookings", value: 1, color: "#eee5dc" }]
              }
              dataKey="value"
              nameKey="name"
              innerRadius="76%"
              outerRadius="97%"
              startAngle={90}
              endAngle={-270}
              stroke="none"
              paddingAngle={stats.confirmed && stats.cancelled ? 4 : 0}
              isAnimationActive={!reduced}
              animationDuration={750}
            >
              {(stats.bookings ? values : [{ color: "#eee5dc" }]).map(
                (item, i) => (
                  <Cell key={i} fill={item.color} />
                ),
              )}
            </Pie>
            {stats.bookings > 0 && <Tooltip />}
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <strong>{formatCount(stats.bookings)}</strong>
          <span>Total orders</span>
        </div>
      </div>
      <div className="donut-legend">
        {values.map((v) => (
          <div key={v.name}>
            <i style={{ background: v.color }} />
            <span>{v.name}</span>
            <strong>{formatCount(v.value)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function Upcoming({ stats }) {
  return (
    <section className="panel upcoming-panel">
      <div className="panel-title">
        <div>
          <h2>Upcoming events</h2>
          <p>
            {formatCount(stats.available)} tickets available across published
            events
          </p>
        </div>
        <Link to="/manage" className="text-link">
          All events <ArrowUpRight />
        </Link>
      </div>
      {stats.next_events.length ? (
        stats.next_events.map((event) => (
          <Link
            className="event-line"
            key={event.id}
            to={"/manage/" + event.id}
          >
            <Photo event={event} />
            <div>
              <strong>{event.title}</strong>
              <small>
                {when(event)} · {event.venue}
              </small>
            </div>
            <Progress event={event} />
          </Link>
        ))
      ) : (
        <p className="stub-msg">
          No upcoming events are published. Create an event to get started.
        </p>
      )}
    </section>
  );
}

function Recent({ stats }) {
  return (
    <section className="panel recent-panel">
      <div className="panel-title">
        <div>
          <h2>Recent bookings</h2>
          <p>Latest reservations</p>
        </div>
        <Link to="/admin/bookings" className="text-link">
          View all <ArrowUpRight />
        </Link>
      </div>
      {stats.recent.length ? (
        stats.recent.map((order) => (
          <Link
            className="order-line"
            key={order.public_id}
            to={"/admin/bookings?id=" + order.public_id}
          >
            <i className="customer-avatar">
              <Ticket />
            </i>
            <div>
              <strong>{order.customer.name}</strong>
              <small>
                {order.event.title} · {money(order.total)}
              </small>
            </div>
            <Status order={order} />
          </Link>
        ))
      ) : (
        <div className="empty-orders">
          <Ticket />
          <h3>No reservations yet</h3>
          <p>New customer reservations will appear here.</p>
          <Link className="text-link" to="/admin/bookings">
            Open bookings <ArrowUpRight />
          </Link>
        </div>
      )}
    </section>
  );
}

function Performance({ stats }) {
  const maximum = Math.max(1, ...stats.categories.map((row) => row.count));
  return (
    <div className="chart-row performance">
      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Bookings by category</h2>
            <p>Total orders across the catalogue</p>
          </div>
          <ChartNoAxesCombined />
        </div>
        {stats.categories.length ? (
          stats.categories.map((row) => (
            <div className="category-bar" key={row.name}>
              <span>{row.name}</span>
              <strong>{formatCount(row.count)}</strong>
              <div>
                <motion.i
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7 }}
                  style={{ width: (100 * row.count) / maximum + "%" }}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="stub-msg">
            Category performance will appear after the first booking.
          </p>
        )}
      </section>
      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Most reserved</h2>
            <p>Leading events by confirmed tickets</p>
          </div>
          <Link to="/admin/reports" className="text-link">
            Reports <ArrowUpRight />
          </Link>
        </div>
        {stats.popular.length ? (
          stats.popular.map((event) => (
            <Link
              className="event-line"
              key={event.id}
              to={"/admin/bookings?event=" + event.id}
            >
              <Photo event={event} />
              <div>
                <strong>{event.title}</strong>
                <small>{event.category_name}</small>
              </div>
              <strong>{formatCount(event.reserved)}</strong>
            </Link>
          ))
        ) : (
          <p className="stub-msg">No confirmed reservations.</p>
        )}
      </section>
    </div>
  );
}

export default function Overview() {
  const { user } = useAccount();
  const [period, setPeriod] = useState("30d");
  const resource = useResource("admin/stats/?period=" + period, true);
  const stats = resource.data;
  return (
    <>
      <div className="overview-title">
        <div>
          <p className="date-label">
            {new Date().toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Kolkata",
            })}
          </p>
          <h1>Welcome, {user.name.split(" ")[0]}.</h1>
          <p>Here’s what’s happening across your events.</p>
        </div>
        <div className="page-actions">
          <button
            className="op-btn"
            onClick={resource.reload}
            aria-label="Refresh dashboard"
          >
            <RefreshCw /> Refresh
          </button>
          <Link to="/manage/new" className="op-btn accent">
            <Plus /> New event
          </Link>
        </div>
      </div>
      {!stats ? (
        <Pending resource={resource} />
      ) : (
        <>
          <div className="metrics">
            <Metric
              featured
              Icon={CircleDollarSign}
              title="Confirmed booking value"
              value={money(stats.value)}
              caption="Reservation value · INR"
              href="/admin/reports"
            />
            <Metric
              Icon={Ticket}
              title="Total bookings"
              value={formatCount(stats.bookings)}
              caption={formatCount(stats.confirmed) + " confirmed orders"}
              href="/admin/bookings"
            />
            <Metric
              Icon={CalendarDays}
              title="Total events"
              value={formatCount(stats.events)}
              caption={formatCount(stats.upcoming) + " upcoming"}
              href="/manage"
            />
            <Metric
              Icon={UsersRound}
              title="Registered customers"
              value={formatCount(stats.customers)}
              caption="Customer accounts"
              href="/admin/customers"
            />
          </div>
          <div className="chart-row">
            <Trend data={stats.trend} period={period} setPeriod={setPeriod} />
            <Breakdown stats={stats} />
          </div>
          <div className="inventory-strip">
            <div>
              <span>Upcoming event occupancy</span>
              <strong>
                {stats.occupancy === null ? "—" : stats.occupancy + "%"}
              </strong>
            </div>
            <div>
              <span>Confirmed seats</span>
              <strong>
                {formatCount(stats.occupied)}{" "}
                <small>/ {formatCount(stats.capacity)}</small>
              </strong>
            </div>
            <div>
              <span>Available seats</span>
              <strong>{formatCount(stats.available)}</strong>
              {stats.held > 0 && (
                <small>{formatCount(stats.held)} on hold</small>
              )}
            </div>
            <Link className="text-link" to="/admin/reports">
              Explore event reports <ArrowUpRight />
            </Link>
          </div>
          <div className="chart-row">
            <Upcoming stats={stats} />
            <Recent stats={stats} />
          </div>
          <Performance stats={stats} />
          <p className="report-time">
            Updated {stamp(stats.updated_at)} IST · Confirmed value is the
            reservation total.
          </p>
        </>
      )}
    </>
  );
}
