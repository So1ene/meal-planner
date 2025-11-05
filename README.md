# 🍽️ Meal Planner

A modern, accessible web application for managing meals and tracking expiry dates. Built with vanilla JavaScript, Supabase, and modern web standards.

## Features

- **Meal Management**: Add, edit, delete meals with descriptions and expiry dates
- **Smart Filtering**: Filter by all/expiring soon/expired/fresh
- **Advanced Sorting**: Sort by date, expiry, or name (ascending/descending)
- **Search**: Debounced search across meal names and descriptions
- **Pagination**: 20 meals per page with smooth navigation
- **Expiry Warnings**: Visual indicators for meals expiring within 3 days
- **Undo Delete**: 5-second window to restore deleted meals
- **Dark Mode**: Automatic dark mode based on system preferences
- **Responsive Design**: Mobile-first with touch-friendly 44px targets
- **Accessibility**: WCAG AA compliant with screen reader support
- **PWA Ready**: Installable as a Progressive Web App

## Security

- All user inputs are sanitized with `escapeHTML()`
- Row Level Security (RLS) enforced at database level
- Password minimum length: 10 characters. Supabase system for email validation and hashing.
- Client-side validation with server-side enforcement via Supabase
- No sensitive data in localStorage

## Accessibility

- WCAG AA compliant
- Keyboard navigation throughout
- Screen reader support with ARIA labels
- Focus trap in modals
- Skip links on all pages
- Semantic HTML5 elements
- 44px minimum touch targets
- Reduced motion support

## Known Limitations

- No offline support
- No real-time sync between tabs (planned feature)
- Image uploads not supported
- No export to CSV/PDF (planned feature)