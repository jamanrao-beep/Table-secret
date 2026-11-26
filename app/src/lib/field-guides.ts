// What Mira says under a field while someone is typing in it: what to write, an example, and what to avoid.
export type FieldGuide = { what: string; example: string; avoid?: string };

export const G: Record<string, FieldGuide> = {
  ownerName: {
    what: "Type your own full name. You are the person who owns or runs the restaurant. We use it to greet you and to address your approval email.",
    example: "Asha Rao",
  },
  phone: {
    what: "A mobile number our team can call or WhatsApp if we need to confirm something. Digits only, with or without +91.",
    example: "98765 43210",
    avoid: "Do not use a landline that nobody answers.",
  },
  contactEmail: {
    what: "A real inbox that you check every day, like Gmail. Your approval email and all updates are sent here.",
    example: "asha.rao@gmail.com",
    avoid: "This is not your login. You pick a username on the third step.",
  },
  restaurantName: {
    what: "The name guests will see on your menu and QR page. Use the name on your signboard.",
    example: "Spice Route Kitchen",
  },
  address: {
    what: "Your street address, the way it appears on Google Maps: building or road, area, then a nearby landmark.",
    example: "12 MG Road, near the clock tower, Indiranagar",
  },
  city: { what: "The city or town where the restaurant is.", example: "Bengaluru" },
  mapsLink: {
    what: "Open your restaurant in Google Maps, tap Share, copy the link and paste it here. This drops a pin so we can verify your location. You can skip this step.",
    example: "https://maps.app.goo.gl/AbCd1234",
  },
  restaurantCode: {
    what: "A short name for your restaurant that goes after the @ in every login there, and in your menu link. Use 3 to 40 letters, numbers or hyphens. Your staff will type it when they sign in, so keep it easy.",
    example: "spice-route",
    avoid: "No spaces or capital letters. It cannot be changed later.",
  },
  username: {
    what: "Pick a short username: 3 to 30 letters, numbers, dots or dashes, with no spaces. Your login is this name, then @, then your restaurant code. Two people at your restaurant cannot share a username, but another restaurant can use the same one.",
    example: "asha  →  asha@spice-route",
    avoid: "It is only a login, not a mailbox. Nobody can email it.",
  },
  password: {
    what: "Choose something only you know: at least 6 characters, with a mix of letters and numbers.",
    example: "Spice@2026",
    avoid: "Do not reuse your bank or email password.",
  },
  password2: { what: "Type the same password again so we know there is no typo.", example: "Spice@2026" },

  guestName: { what: "Your name, so our team knows who tried the app.", example: "Asha Rao" },
  guestEmail: {
    what: "Your real email. We send a 6-digit code there to confirm it is you. The guest week is one per person.",
    example: "asha.rao@gmail.com",
    avoid: "Check spam or promotions if the code is slow to arrive.",
  },

  loginEmail: {
    what: "Your username, or your whole login ID if you have one. Managers and waiters type their username here and their restaurant code in the box above. The Super Admin types an email.",
    example: "rahul",
    avoid: "Not your Gmail address.",
  },
  loginPassword: {
    what: "The password you created. If your manager just made your account, type the temporary password they gave you. You will choose your own next.",
    example: "the one you set, like Spice@2026",
  },

  currentPassword: {
    what: "The password you used to sign in just now. On your first sign-in this is the temporary password you were given.",
    example: "the temporary password from your manager",
  },
  newPassword: {
    what: "Your new secret password: at least 6 characters, and different from the temporary one.",
    example: "Table#Secret7",
    avoid: "Do not use your name or phone number.",
  },
  newPassword2: { what: "Type the new password again to make sure it matches.", example: "Table#Secret7" },

  dishName: {
    what: "What guests will read on the menu. Keep it short and specific, the way you would say it to a customer.",
    example: "Paneer Butter Masala",
  },
  dishDescription: {
    what: "One or two sentences: the main ingredients, how it is cooked and what makes it special. Up to 350 characters.",
    example: "Soft paneer cubes in a creamy tomato gravy, finished with butter and kasuri methi.",
  },
  dishPrice: { what: "The price of one portion in rupees. Numbers only, no ₹ sign.", example: "295" },
  dishCategory: {
    what: "A group name so guests find the dish easily. It becomes a heading on your menu.",
    example: "Starters",
  },
  dishAllergens: {
    what: "List anything a guest with an allergy should know about, separated by commas. Leave blank if none.",
    example: "Milk, cashew, gluten",
  },

  waiterName: { what: "The waiter's own name. It appears on the orders they handle.", example: "Rahul Sharma" },
  waiterEmail: {
    what: "A short username for this waiter: 3 to 30 letters, numbers, dots or dashes. They sign in with your restaurant code, this username and the temporary password. Two people at your restaurant cannot share a username, so add a number if the name is taken.",
    example: "rahul, or rahul2 for a second Rahul",
  },
  waiterPass: {
    what: "A temporary password you will share with the waiter. They change it on first sign-in. Leave it blank and we make a strong one for you.",
    example: "Tmp@4821",
  },

  restName: { what: "Your restaurant's public name, shown on the menu page and the QR sheet.", example: "Spice Route Kitchen" },
  tagline: { what: "One friendly line under the name. Keep it warm and short.", example: "Slow-cooked curries, since 1998" },
  menuNote: {
    what: "Anything guests must know before ordering: tax, service charge, allergy information or timings.",
    example: "Prices include 5% GST. Please tell your waiter about allergies.",
  },

  orderTable: { what: "Type a table number to see only that table's orders.", example: "8" },
  orderSearch: { what: "Type a guest's name, an order number or a table to find an order fast.", example: "Priya  or  #1042" },
  cancelReason: {
    what: "Tell the guest briefly and politely why the order cannot be served. They see this exact text on their order screen.",
    example: "Sorry, this dish has just run out.",
    avoid: "Keep it short and kind, no blame.",
  },
  dateFrom: { what: "The first day of the range, written year-month-day.", example: "2026-10-01" },
  dateTo: { what: "The last day of the range, written year-month-day.", example: "2026-10-31" },
};
