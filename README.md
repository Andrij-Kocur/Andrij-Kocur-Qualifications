# Andrij Kocur · Certificates

<!-- CERTS:START -->
**Live site:** https://&lt;username&gt;.github.io/&lt;repository&gt;/

29 certificates across 4 fields. Latest: FactoryTalk View ME and PanelView Plus Programming (CCV204A) (29 Jan 2026).

### PLC & Automation
- FactoryTalk View ME and PanelView Plus Programming (CCV204A) (29 Jan 2026)
- SI Visualization Capability (27 Jan 2026)
- Control Capability Assessment (25 Jan 2026)
- TIA Portal: Organization Blocks (31 Dec 2025)
- TIA Portal: PLC Tags (31 Dec 2025)
- TIA Portal: Functions and Function Blocks (31 Dec 2025)
- SIMATIC: Basics for Programming PLCs (18 Dec 2025)
- TIA Portal: Program Blocks (17 Dec 2025)
- WinCC Unified: Manual Modernization & Optimization (V20) (16 Dec 2025)
- WinCC Unified: Modernization Process (V20) (16 Dec 2025)
- TIA Safety: Basics (16 Dec 2025)
- WinCC Unified: Introduction and General Notes (V20) (26 Nov 2025)
- WinCC: Introduction to TIA Portal and HMI (26 Nov 2025)

### Database, Server & Reporting
- 70-462: SQL Server Database Administration (DBA) (5 Nov 2024)
- 70-461, 761: Querying Microsoft SQL Server with Transact-SQL (15 Oct 2024)
- Microsoft SQL Server Reporting Services (SSRS): 2022 Edition (20 Aug 2024)

### Engineering
- BEng Electronic Engineering (20 May 2025)
- FEKO 2018 Electromagnetic Simulation: Fundamentals (30 Jul 2019)

### Business & Other
- Microsoft Project Training (5 Jun 2023)
- Project Management Templates (5 Jun 2023)
- Microsoft Excel Training (4 Jun 2023)
- Scrum Product Owner Certification Training (2 Jun 2023)
- Scrum Master Training (2 Jun 2023)
- PMI-ACP Training (2 Jun 2023)
- Agile Scrum Training (2023)
- PMP Training (2023)
- Six Sigma Training (2023)
- Jim Leech Mastercard Foundation Fellowship on Entrepreneurship (30 Aug 2021)
- Pitching Ideas and Business Concepts (25 Jul 2021)
<!-- CERTS:END -->

<details>
<summary>Adding a certificate</summary>

```bash
pip install -r scripts/requirements.txt
python scripts/add_cert.py path/to/certificate.pdf \
  --title "Certificate name" --issuer "Issuer" \
  --date 2026-03-14 --category plc --tags "Siemens,TIA Portal"
git add -A && git commit -m "Add certificate" && git push
```

Or edit `certificates.json` by hand and drop the files in `assets/certs/`.
This list refreshes itself on every push.

</details>
