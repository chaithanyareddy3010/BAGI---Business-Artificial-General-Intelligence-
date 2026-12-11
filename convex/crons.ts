import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Auto-refresh: every 10 minutes, start the hunts whose next run is due.
crons.interval("dispatch due hunts", { minutes: 10 }, internal.hunts.dispatchDue, {});

export default crons;
