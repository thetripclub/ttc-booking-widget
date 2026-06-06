# TTC Booking Widget

Dependency-free, multi-tenant booking widget for TTC brand websites.

## Develop

```sh
npm run dev
```

Open `http://127.0.0.1:3104`.

## Deploy

The `public` directory can be deployed to any static host. A production Nginx
container is also included:

```sh
docker build -t ttc-booking-widget .
docker run --rm -p 8080:80 ttc-booking-widget
```

Set `NUXT_PUBLIC_WIDGET_URL` in TripClub Admin to the public HTTPS origin.
Full integration and channel setup instructions are in
[`docs/EMBED.md`](docs/EMBED.md).
