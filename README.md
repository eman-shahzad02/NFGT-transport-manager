# NFGT Transport Manager — Mobile App

> **Status: Pre-release prototype — under active development.** The application runs on local demo data stored on the device. Production backend integration, live route tracking, and push notifications are not yet implemented.

A cross-platform transport and logistics management application built with **React Native, Expo, and TypeScript**. It provides dedicated interfaces for administrators, customers, drivers, and transporters to explore transport operations and shipment workflows in one mobile application.

## Overview

The application is organized around four user roles:

* **Admin:** Operations dashboards, order management, finance records, fleet oversight, and document management.
* **Customer:** Load creation, quote requests, order tracking, and rental workflows.
* **Driver:** Job management, trip check-ins, trip history, and earnings views.
* **Transporter:** Load bidding, order management, fleet and driver management, and compliance documents.

## Key Features

* Role-based navigation and dedicated user interfaces.
* Transport workflow covering load creation, bidding, order assignment, trip execution, and completion.
* Fleet, vehicle, driver, and compliance-document management.
* Local financial records, including invoices, payments, expenses, and earnings views.
* In-app notifications and support workflows.
* Multilingual interface with right-to-left (RTL) layout support.
* UAE-specific formatting for currency (AED), phone numbers, and distance units.

**Implementation note:** Features currently use local demo data. Route-tracking views are simulated; device location is used for one-shot trip check-ins. The application is not connected to live transport services.

## Technology Stack

| Area              | Technologies                                 |
| ----------------- | -------------------------------------------- |
| Framework         | Expo SDK 57, React Native 0.86               |
| Language          | TypeScript (strict mode)                     |
| UI                | React 19, custom components and theme system |
| Navigation        | React Navigation 7                           |
| State management  | React Context                                |
| Local persistence | AsyncStorage                                 |
| Networking        | Axios client scaffold, NetInfo               |
| Device features   | Expo Location, Expo Image Picker             |
| Code quality      | ESLint, TypeScript type checking             |

## Localization

The application has four fully translated languages:

* English
* Arabic (RTL)
* Urdu (RTL)
* Hindi

Bengali, Tagalog, Turkish, and Russian are registered as upcoming languages and currently fall back to English.

## Development Status

**Implemented locally**

* Four role-based interfaces and navigation.
* Local data repository with seeded demo records.
* Core transport and fleet-management workflows.
* Localization system with four translated languages.

**Planned / not yet implemented**

* Production backend and proper server-side authentication.
* Real-time GPS tracking and server-side location updates.
* Push notifications.
* Payment gateway integration and complete tax-invoicing functionality.
* Automated test coverage and CI checks.
* Translation completion for all registered languages.

This project remains under active development and has not been published to an app store.

## Getting Started

### Requirements

* Node.js (LTS recommended)
* npm
* Expo Go, an Android emulator, or an iOS simulator

### Installation

```bash
git clone https://github.com/eman-shahzad02/NFGT-transport-manager.git
cd NFGT-transport-manager
npm install
npm start
```

Follow the Expo development-server instructions to open the application on a supported device or emulator.

The application uses local demo data and does not currently require a production backend.

### Quality Checks

```bash
npm run typecheck
npm run lint
```

## Repository Structure

```text
src/
  components/    Shared UI components
  contexts/      Authentication, language, and theme contexts
  i18n/          Language registry and translations
  navigation/    Root and role-specific navigation
  screens/       Admin, customer, driver, transporter, auth, and settings
  services/      Local data repository, domain services, API scaffold
  theme/         Design tokens and styling
  types/         Application and navigation types
  utils/         Formatting and validation utilities
```

## Author

**Eman Shahzad** —Contributing to the development of the company's logistics and fleet management application.

## License

See the [`LICENSE`](LICENSE) file.

## Disclaimer

This is a pre-release prototype for demonstration and portfolio purposes. Demo authentication, local records, and simulated tracking do not represent production integrations or live transport operations.
