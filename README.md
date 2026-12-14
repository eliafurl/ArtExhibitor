# Art Exhibitor

Welcome to the Art Exhibitor project! This application retrieves and displays NFTs from wallet addresses using the OpenSea API. It includes modularized backend architecture, environment variable management, unit tests, and a React-based frontend.

---

## **Table of Contents**
- [Art Exhibitor](#art-exhibitor)
  - [**Table of Contents**](#table-of-contents)
  - [**Features**](#features)
  - [**Prerequisites**](#prerequisites)
  - [**Installation**](#installation)
  - [**BackEnd Configuration**](#backend-configuration)
  - [**Frontend Setup**](#frontend-setup)
  - [**Usage**](#usage)
  - [**Testing**](#testing)
    - [Backend](#backend)
    - [Frontend](#frontend)
  - [**Roadmap**](#roadmap)
  - [**Contributing**](#contributing)

---

## **Features**
- Fetch NFT metadata from wallet addresses using the OpenSea API.
- Display NFTs in a customizable slideshow with user-configurable settings.
- Show relevant NFT metadata (e.g., artist name, artwork title).
- Add/remove wallets and hide specific NFTs.

---

## **Prerequisites**
1. **Python**: Version 3.10 or later.
2. **Node.js**: Version 16 or later.
3. **Pip**: Ensure you have `pip` installed.
4. **Virtual Environment (Recommended)**: Use Python’s `venv` module for managing dependencies.

---

## **Installation**
1. Clone the repository:
   ```bash
   git clone git@github.com:eliafurl/ArtExhibitor.git
   cd ArtExhibitor
   ```

2. **Backend Setup**:
   - Create and activate a virtual environment:
      ```bash
      cd backend
      python -m venv art_exhibitor
      source art_exhibitor/bin/activate  # For Linux/Mac
      art_exhibitor\Scripts\activate   # For Windows
      ```
   - Install the required dependencies:
      ```bash
      pip install -r requirements.txt
      ```
   - Create a `.env` file in the project root:
      ```bash
      touch .env
      ```
   - Add your OpenSea API key to the `.env` file: ([How to get an OpenSea API key](https://docs.opensea.io/reference/api-keys))
      ```plaintext
      OPENSEA_API_KEY=<your_api_key_here>
      ```
   - Add your test wallets to the `.env` file:
      ```plaintext
      TEST_WALLET_1=<your_wallet_1_address_here>
      TEST_WALLET_2=<your_wallet_2_address_here>
      ```

3. **Frontend Setup**:
   - Navigate to the `frontend` directory:
      ```bash
      cd frontend
      ```
   - Install Node.js dependencies:
      ```bash
      npm install
      ```
   - Start the React development server:
      ```bash
      npm start
      ```
   - Open `http://localhost:3000` in your browser to view the app.

## **Usage**
1. **Backend**:
   - Ensure your virtual environment is activated, Navigate to the `backend` directory, and start the backend server:
     ```bash
     cd backend
     python -m src.application.app
     ```

2. **Frontend**:
   - Navigate to the `frontend` directory and start the development server:
     ```bash
     cd frontend
     npm start
     ```

3. Interact with the application via the browser. To open the Control Panel, move the mouse (or tap the screen) and click the gear button in the top-right corner, or press `S`. The button and the cursor fade out after 3 seconds without activity, leaving only the artwork. Wallets, display settings and collections are saved by the backend, so they're still there after a reload or restart.

   The frontend calls the backend on port `5001` of the same host it was opened from. To use another address, start it with `REACT_APP_API_URL=http://<host>:<port> npm start`.

4. **Using a phone as a remote** (optional): on a phone, the app shows only the Control Panel, full screen, so you can change wallets, settings and collections while the artwork plays on another screen. The phone must be on the same Wi-Fi network as the computer running the app.
   1. Find the computer's IP address on the network. On a Mac: `ipconfig getifaddr en0` (e.g. `192.168.1.86`).
   2. Start the backend so it accepts other devices. Put everything on **one line**, and replace `<IP>` with the address from step 1:
      ```bash
      cd backend
      FLASK_HOST=0.0.0.0 CORS_ORIGINS="http://localhost:3000,http://<IP>:3000" python -m src.application.app
      ```
      The server should print `Running on http://<IP>:5001`. If it only shows `127.0.0.1`, the variables didn't reach it.
   3. Start the frontend as usual (`npm start`). It already accepts other devices.
   4. On the phone, open `http://<IP>:3000`, including `http://`.

   If the page doesn't open: check that the phone isn't on a guest network (these often block devices from reaching each other), turn off any VPN on the phone, and check that the computer's firewall allows incoming connections for Python and Node. If the page opens but shows no wallets, the backend isn't reachable or `CORS_ORIGINS` doesn't contain the exact address you opened. See [backend/README.md](backend/README.md#editing-from-other-devices-eg-a-phone).

   There's no login: anyone on the network can change the setup. The IP address can change when the computer reconnects, so check it again if the phone stops connecting.

---

## **Testing**
### Backend
1. Run all backend tests:
   ```bash
   cd backend
   ./run_tests.sh
   ```

2. View coverage report:
   ```bash
   pytest --cov=src --cov-report=term-missing
   ```

### Frontend
1. Run React tests:
   ```bash
   cd frontend
   npm test
   ```

---

## **Roadmap**
Planned improvements are listed in [ROADMAP.md](ROADMAP.md).

---

## **Contributing**
1. Fork the repository and create your feature branch:
   ```bash
   git checkout -b feature-name
   ```

2. Make your changes and commit:
   ```bash
   git commit -m "Add some feature"
   ```

3. Push to your branch:
   ```bash
   git push origin feature-name
   ```

4. Open a pull request on GitHub.

---

Feel free to reach out for any questions or suggestions!

---