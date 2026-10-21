import type { TourStep } from "@/components/Tour";

const ORDERS = "/(manager)/(tabs)/orders";
const MENU = "/(manager)/(tabs)/menu";
const TEAM = "/(manager)/(tabs)/waiters";
const ANALYTICS = "/(manager)/(tabs)/analytics";

// The full tutorial, shown once per install. Mira drives the app: it changes screens, opens the menu and
// the add-dish form, and lights up each feature while it explains it.
export function managerSteps(opts: { guest: boolean; trial: boolean; maxDishes?: number | null }): TourStep[] {
  const steps: TourStep[] = [
    {
      route: ORDERS,
      title: "Hi, I'm Mira! 👋",
      text: "I'll show you every feature of Table Secret in about two minutes. Tap Next when you're ready for the next part, or Skip if you'd rather explore alone.",
    },
    {
      route: ORDERS,
      target: "kpis",
      title: "Your orders, sorted",
      text: "Three tabs sort everything: New needs you now, In progress is in the kitchen, Done is delivered. Each shows a live count, and a new order lands here by itself.",
    },
    {
      route: ORDERS,
      target: "alertToggle",
      title: "The bell",
      text: "Tap the bell to turn the buzz on or off. When it is on, your phone vibrates for each new order, and with notifications allowed you are alerted even when the app is closed.",
    },
    {
      route: ORDERS,
      target: "orderViews",
      title: "More views",
      text: "The three dots open older views: earlier unfinished orders, the full history for any date, and cancelled tickets with their reasons.",
    },
    {
      route: ORDERS,
      target: "orderFilters",
      title: "Find any order",
      text: "Tap the magnifier to search by guest name, order number or table. The list narrows as you type.",
    },
    {
      route: ORDERS,
      title: "One big button per order",
      text: "Each order shows a single button for its next step: Accept, then Start preparing, then Confirm delivered. Cancelling lives in the three dots on the order, and needs a reason the guest will see. Table requests like Call waiter or Bill pop up at the top.",
    },
    {
      route: MENU,
      target: "addDish",
      title: "Build your menu",
      text: opts.guest
        ? `Tap + Add dish to create a dish. In guest mode you can have up to ${opts.maxDishes ?? "a limited number of"} dishes. Registering removes the limit.`
        : "Tap + Add dish to create a dish. Add as many as you like.",
    },
    {
      route: MENU,
      action: "openAddDish",
      title: "Everything about a dish",
      text: opts.guest
        ? "Name, description, price, category, allergens, spice level and taste, plus switches for vegetarian, secret dish and available. Photos are locked until you register."
        : "Name, description, price, category, allergens, spice level and taste, plus switches for vegetarian, secret dish and available. You can even add a photo.",
    },
    {
      route: MENU,
      action: "closeAddDish",
      target: "dishList",
      title: "Sold out in one tap",
      text: "Flip a dish's switch to mark it sold out and it disappears from guests' ordering. Edit changes a dish, and you can delete it inside Edit.",
    },
    {
      route: MENU,
      title: "Save to go live",
      text: "Changes stay in a draft until you press Save at the bottom. Then your customers see the new menu straight away. Secret dishes stay hidden behind the guest's Unlock the secret button.",
    },
    {
      route: TEAM,
      target: "addWaiter",
      title: "Add a waiter account",
      text: opts.guest
        ? "Create a login for a waiter here. The guest sandbox allows one so you can try it."
        : "Create a login for each waiter. We make a temporary password you can copy or share, and they choose their own on first sign-in.",
    },
    {
      route: TEAM,
      target: "waiterList",
      title: "Manage your team",
      text: "Suspend someone who is off, reset a forgotten password, or remove them for good. Waiters only see orders and table requests, never your sales.",
    },
    {
      route: ANALYTICS,
      target: "analytics",
      title: "Know how you're doing",
      text: "The Insights tab holds your reports. This month's sales are at the top, and below are four more reports. I'll open each one.",
    },
    {
      route: "/(manager)/sales",
      title: "Monthly sales",
      text: "Delivered orders and sales value by day, with a bar chart. Use the arrows to see previous months.",
    },
    {
      route: "/(manager)/performance",
      title: "Dish performance",
      text: "See your best seller, highest earner and top rated dish, plus dishes that haven't sold. Switch between today, this month or any date range.",
    },
    {
      route: "/(manager)/reviews",
      title: "Customer reviews",
      text: "Private feedback from guests, newest first. Mark each review as read so nothing is missed.",
    },
    {
      route: "/(manager)/insights",
      title: "Daily insights",
      text: "Every morning we summarise yesterday: best seller, top rated dish and what didn't sell. No spreadsheets needed.",
    },
    {
      route: "/(manager)/settings",
      title: "Restaurant details",
      text: "Change your name, tagline and menu note. The switch here pauses customer ordering when you're closed or too busy.",
    },
    {
      route: "/(manager)/qr",
      title: "Your QR code",
      text: "Print this QR for every table. Guests scan it to see your menu and order, with no app to install. You can copy or share the link too.",
    },
    {
      route: ORDERS,
      action: "openDrawer",
      title: "The menu holds the rest",
      text: "Tap the three lines at the top left any time. Restaurant details, QR code, plans and billing, this tour, your account and sign out are all inside.",
    },
    {
      route: ORDERS,
      action: "closeDrawer",
      target: "trial",
      title: opts.guest ? "You're in guest mode" : opts.trial ? "Your free trial" : "Your plan",
      text: opts.guest
        ? "This counts down your guest week. Features with a 🔒 unlock when you register your restaurant, which also starts your free trial."
        : opts.trial
        ? "This timer counts down your free trial. Tap it any time to pick a plan."
        : "Tap here to see your plan and billing details.",
    },
    {
      route: "/plans",
      title: "Plans that grow with you",
      text: opts.guest
        ? "Monthly, half-yearly or yearly. Yearly saves the most. Plans unlock once you register your restaurant."
        : "Monthly, half-yearly or yearly. Yearly saves the most. Choose one and our team will contact you to complete payment.",
    },
    {
      route: ORDERS,
      title: "You're all set! 🎉",
      text: "Try ordering from your own menu link to see an order arrive here. I'm always one tap away: tap the Mira icon at the top right to ask me anything, or open the menu and choose Take the tour to see me again.",
    },
  ];
  return steps;
}

export function waiterSteps(): TourStep[] {
  return [
    {
      route: "/(waiter)",
      title: "Hi, I'm Mira! 👋",
      text: "I'll show you everything a waiter needs in under a minute. Tap Next to move on, or Skip.",
    },
    {
      route: "/(waiter)",
      target: "kpis",
      title: "Your orders, sorted",
      text: "Three tabs sort everything: New needs you now, In progress is in the kitchen, Done is delivered. Each shows a live count, and a new order lands here by itself.",
    },
    {
      route: "/(waiter)",
      target: "alertToggle",
      title: "The bell",
      text: "Tap the bell to turn the buzz on or off. When it is on, your phone vibrates for each new order, and with notifications allowed you are alerted even when the app is closed.",
    },
    {
      route: "/(waiter)",
      target: "orderViews",
      title: "More views",
      text: "The three dots open older views: earlier unfinished orders, the full history for any date, and cancelled tickets with their reasons.",
    },
    {
      route: "/(waiter)",
      target: "orderFilters",
      title: "Find any order",
      text: "Tap the magnifier to search by guest name, order number or table. The list narrows as you type.",
    },
    {
      route: "/(waiter)",
      title: "One big button per order",
      text: "Each order has one button for its next step: Accept when it arrives, Start preparing when the kitchen begins, Confirm delivered when it reaches the table. The three dots on an order cancel it, with a reason the guest sees.",
    },
    {
      route: "/(waiter)",
      title: "Table requests",
      text: "When a guest taps Call waiter or Ask for the bill on the menu, it pops up at the top of this screen. Tap Done when you've helped them.",
    },
    {
      route: "/(waiter)",
      target: "account",
      title: "Your account",
      text: "Change your password or sign out here, and replay this tour any time. Happy serving! 🍽️",
    },
  ];
}
