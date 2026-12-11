NEW DIMENSION CHURCH OF NORTHEAST — WEBSITE PACKAGE

1. This is a static, multi-page website ready for Netlify drag-and-drop deployment. Upload the ZIP using Netlify Deploy manually or unzip and upload the folder.
2. Keep all HTML files, style.css and assets/ together at the ZIP root.
3. Preview the Netlify URL before pointing NDNortheast.org at it.
4. The opening worship video and photos are carried over from the earlier approved website package.
5. Watch Live: Use the Git-backed Netlify deploy so it includes the latest-service function. The page checks the church’s YouTube Live tab for active broadcasts and recent replays. It keeps direct YouTube and Facebook links available if detection or embedded playback fails. To verify embedded playback, test the page during a public service with embedding enabled on YouTube.
6. PayPal: the supplied token-based PayPal link may expire. Replace with a permanent PayPal donation button URL and test before launch.
7. Salvation: response currently uses church email; replace with a dedicated salvation response form when supplied.
8. New Member Manual: deliberately NOT included in this public package. Do not upload it into public assets. Distribute securely only after church membership confirmation.
9. Review ministry leadership, child safety/privacy requirements, service times, video rights, and all outgoing links before publishing.
10. The site is not deployed to Netlify by this package.

UPDATE: Dedicated leadership.html page added. Leadership names moved off Ministries page. Navigation updated across all pages.

11. Volunteer page uses a prefilled email (mailto), not a hosted form. It requires the visitor to send the email; consider replacing with Tally once a volunteer form URL is available.
12. Leadership photos have NOT been added; use real photos with permission.

13. Special events: Copy an event article inside #calendarSpecials in calendar.html. Give the article a new, stable ID and give its h3 a unique ID that matches aria-labelledby. Update the title, visible Eastern Time, and the time element's datetime with the matching offset (-05:00 EST or -04:00 EDT). Update the location, optional details, and optional registration link, keeping their data-event attributes. If an end time is confirmed, add a second <time data-event-end datetime="..."> with its own offset; otherwise leave it out. Keep the download link markup as-is. The calendar automatically adds the card, gold day marker, and .ics download for the selected month.

Google review buttons link to the church Google Maps listing, not the old website.
ADMIN NOTE: A secure two-user CMS dashboard is NOT installed. This static ZIP cannot securely manage users or publish content. Connect a Git-backed CMS and invite two separate admins before advertising an admin login.
