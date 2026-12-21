# Prompts Used

1. "Build a Class Waitlist SMS Notification interface: staff can add classes with seat capacity, add students with phone numbers, students get enrolled if a seat is free or waitlisted if the class is full. Clean monochromatic corporate design, 16px/32px spacing."
2. "When an enrolled student is removed, automatically promote the first waitlisted student and send them an SMS notification through a Twilio mock — record every SMS in a visible log with provider, status and message id."
3. "Add the unhappy paths: friendly 'No data found' empty states, a visual loading indicator for slow 3G, and validation that prevents submission and highlights missing or malformed fields in red, including phone format."
4. "Make all interactive elements keyboard accessible with labels and ARIA attributes, sanitize text inputs against XSS before storing, and log an analytics message to the console on primary actions."
5. "Protect the tool with Google staff login, store classes, entries and the SMS log in a Cloudflare D1 database, verify login tokens server-side, and document the database schema and API contracts in the README."
