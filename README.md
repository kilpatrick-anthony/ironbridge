# Iron Bridge Machinery

English and Thai website review drafts, built for `ironbridgemachinery.com`. The site uses static HTML, CSS and JavaScript, with a Vercel Function for enquiry delivery.

## Preview in Codespaces

```sh
npm run build
npm run preview
```

Open port **4173** from the Codespaces **Ports** panel and append `/inspections/` or `/th/inspections/` to the forwarded address. Locally, open [Machinery Inspections in English](http://localhost:4173/inspections/) or [Machinery Inspections in Thai](http://localhost:4173/th/inspections/). Use the flags in either header to switch languages. Run the build again after editing a source file, then refresh the browser. The build replaces the generated `dist/` directory.

The static preview displays the enquiry form and offers an email link. Form submissions require the Vercel Function and live delivery settings. Sourcing needs a machine type or model. Inspection accepts a listing link or the machine type or model. The coverage map prefills the current machine location for inspections and the delivery location for Thailand sourcing.

## Deploy from GitHub

Import the repo from GitHub. Vercel serves the static `dist/` output and runs `api/enquiry.js` at `/api/enquiry`. For a static-only preview on Cloudflare Pages, use the repository root, no framework preset, build command `npm run build`, and output directory `dist`. Review the preview deployment before connecting the production domain. The review pages use a robots meta tag to keep them out of search results. Remove it once the site is approved for launch. The alternate-language links in each page head point to the corresponding production URLs.

[Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Vercel build settings](https://vercel.com/docs/builds/configure-a-build)

## Enable enquiry delivery

Both enquiry types go to `info@ironbridgemachinery.com` through the Resend Email API. The sender comes from Vercel configuration. The buyer’s email, when supplied, is used for Reply-To. The endpoint validates the form, checks same-origin browser submissions and rejects a filled honeypot field. Resend deduplicates retries with the same submission ID for 24 hours. Run the endpoint tests with `npm test`. [Resend Send Email API](https://resend.com/docs/api-reference/emails/send-email) · [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

| Vercel variable | Value |
| --- | --- |
| `RESEND_API_KEY` | Resend API key with sending access for your verified sending domain. Store as a Vercel Secret. |
| `ENQUIRY_FROM` | A bare sender address on the Resend-verified domain or subdomain, for example `enquiries@send.ironbridgemachinery.com`. |
| `ENQUIRY_DELIVERY` | Unset to keep the form disabled, `test` for private inbox tests, or `live` after receipt is confirmed. |
| `ENQUIRY_TEST_TOKEN` | A long random token for private test requests. Store as a Vercel Secret and remove it after testing. |

1. Set up `info@ironbridgemachinery.com` with your mailbox provider and confirm that it can receive mail. Add and verify the sending domain or subdomain in Resend using the DNS records supplied by Resend. [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction)
2. In the Vercel Preview environment, set the four variables with `ENQUIRY_DELIVERY=test` and redeploy the preview. The public form stays disabled. [Vercel environment variables](https://vercel.com/docs/environment-variables)
3. Use the preview URL for the private request below. Run it once for sourcing and again for inspection. For the second request, set `"intent":"inspection"` and supply a sample `"listing":"https://example.com/machine"`. Each command generates a fresh request ID. Confirm both `[TEST]` messages actually arrive and contain the expected details and Reply-To.
4. After confirming receipt, configure `RESEND_API_KEY` and `ENQUIRY_FROM` for Production, set `ENQUIRY_DELIVERY=live` there, and redeploy. Verify that the form is enabled and check both enquiry types through the production UI. To disable the form, unset `ENQUIRY_DELIVERY` and redeploy.

```bash
preview_url='https://YOUR-PREVIEW-URL'
read -rs -p 'Enquiry test token: ' enquiry_test_token
printf '\n'
request_id="$(node -p 'crypto.randomUUID()')"
printf 'Authorization: Bearer %s\n' "$enquiry_test_token" |
  curl --fail-with-body --header @- --header 'Content-Type: application/json' \
    --data "{
      \"requestId\":\"$request_id\",\"website\":\"\",\"intent\":\"source\",
      \"machine\":\"20-tonne excavator\",\"budget\":\"50000\",\"currency\":\"USD\",
      \"timeframe\":\"3 months\",\"machineLocation\":\"Rotterdam\",\"destination\":\"Bangkok\",
      \"name\":\"Review test\",\"company\":\"Iron Bridge\",\"email\":\"review@example.com\"
    }" "$preview_url/api/enquiry"
unset enquiry_test_token
```

If Vercel Deployment Protection is on, authenticate the request through the project’s existing protection settings. A response of `{"accepted":true}` confirms Resend accepted the message. Check the mailbox itself before enabling live delivery.

## Edit the draft

- Edit the English copy in `site/index.html` and Thai copy in `site/th/index.html`. Both pages share the same stylesheet, enquiry script and photos. Keep the section IDs, form field names and mode identifiers consistent across both pages. Form feedback and category prefills are defined in each page’s HTML.
- Both pages use the supplied dark logo at `site/assets/photos/iron-bridge-logo-dark.png` in the header and footer. To swap it, update the image path and dimensions in both locations. The colour variables are at the top of `site/assets/site.css`. Photos are in `site/assets/photos/`. Update each photo’s alternative text, CSS crop position and credits when replacing it. You can remove an image element to use the section’s typography-led layout.
- The footer’s LinkedIn icon links to the company page. When the remaining official URLs are available, replace each corresponding placeholder button with a link using the same `.social-link` class on both language pages.

## Inspection coverage and example

- Edit country coverage, regional entries and Iron Bridge locations in [coverage.json](site/assets/maps/coverage.json). Coordinates use longitude, latitude in decimal degrees. The MEVAS coverage page was checked on **27 November 2026**. The map includes the published country list and additional countries named in the same page’s regional descriptions. Western North Africa and the GCC are represented as regions. [MEVAS coverage](https://mevas.net/where-mevas-inspects-machinery)
- Thailand is a featured buyer and delivery market. If Justin confirms on-site inspection capability, add `"direct-inspection"` to the existing `TH` entry’s `capabilities` array. The same marker will offer both enquiry actions.
- The basemap is a cropped and projected SVG of Natural Earth’s public-domain 1:110m Admin 0 Countries dataset, version 5.1.2. The map runs locally in the browser and uses approximate marker coordinates. [Natural Earth source dataset](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_countries.geojson) · [Natural Earth terms](https://www.naturalearthdata.com/about/terms-of-use/)
- Both homepages and both inspections pages link to the English [Iron Bridge Sample Machinery Condition Report](site/assets/reports/iron-bridge-sample-machinery-condition-report.pdf). The report and inspections galleries share the fictional reference IB-SAMPLE-001 and four illustrative photos of a separate excavator from [inspection-sample](site/assets/photos/inspection-sample/). Keep the website and report details in sync if the example changes.

## Photography, fonts and icons

The photographs are illustrative. The source and licence record is below.

| Placement | Creator | Licence and attribution | Modifications | Source |
| --- | --- | --- | --- | --- |
| English and Thai homepage heroes | greens_pics (ABC Open contributor) | Unverified | Restored and upscaled with OpenAI ImageGen. Responsive 648 px, 1080 px and 1536 px WebP with CSS crop and dark overlay. | [Mining trucks lined up at dawn](https://www.abc.net.au/news/rural/2020-02-14/mining-industry-facing-growing-uncertainty-coronavirus-spreads/11963306) |
| Excavators | Phú Thái Cat | Unverified | Cropped to 720 × 720 and converted to WebP. | [CAT excavator fleet, Justin’s image 12](https://www.phuthaicat.com.vn/vi/news/ban-giao-gan-100-may-dao-cat-320gx-330gc) |
| Telehandlers | Jongleur100 | Worldwide public-domain release by the creator, attribution optional | Cropped to 3:2, saturation reduced, resized and converted to WebP. | [JCB 532s.jpg and licence](https://commons.wikimedia.org/wiki/File:JCB_532s.jpg#Licensing) |
| Wheel Loaders | Volvo Construction Equipment | Unverified | Cropped to 720 × 720 and converted to WebP. | [Volvo L350H, Justin’s image 23](https://www.volvoce.com/united-states/en-us/products/wheel-loaders/l350h/) |
| Dump trucks | Supplied by Iron Bridge | — | Converted to WebP. Responsive CSS crop. | [Volvo dump truck fleet](site/assets/photos/volvo-dump-truck-fleet.webp) |
| Screeners & Crushers | Tractafric Equipment, supplied by Iron Bridge | Unverified | Existing WebP with CSS crop. | [CAT articulated dump truck service photo](https://www.tractafric-equipment.com/tae_images/64ebe6696109e.jpg) |
| Bulldozers | Peterson Cat | Unverified | Cropped to 720 × 720 and converted to WebP. | [CAT D10T2, Justin’s image 4](https://www.petersoncat.com/sites/default/files/products/gallery/2024/alpha/31181-4.jpg) |
| Cranes | Action Construction Equipment Ltd. | Pexels License, attribution optional | Cropped to 720 × 720 and converted to WebP. | [Orange hydraulic mobile crane](https://www.pexels.com/photo/orange-hydraulic-mobile-crane-in-industrial-area-29412720/) |
| Trucks | Alex Kovshovik | Pexels License, attribution optional | Cropped to 720 × 720 and converted to WebP. | [Red semi-truck on an Oregon highway](https://www.pexels.com/photo/red-semi-truck-on-scenic-oregon-highway-37538286/) |
| Homepage inspection scene | Caterpillar | Unverified | Restored with OpenAI ImageGen. Responsive 864 px, 1360 px and 1805 px WebP with CSS crop. | [CAT excavator loading a truck in a quarry](https://www.cat.com/en_US/articles/for-owners/find-the-correct-truck-pass-match.html) |
| Inspections page scene | Komatsu New Zealand | Unverified | Cropped to 4:3. Responsive 640 px, 1120 px and 1600 px WebP. | [Komatsu HD405 service photo](https://komatsu-nz.twic.pics/getattachment/de279885-8fbf-45de-9fea-4a521f6120ca/Service_32_Edit.jpg) |
| Sample report and Inspections galleries | Delta Machinery | Unverified | Four views of stock E05928, resized to 1440 × 960. WebP in the gallery and JPEG in the PDF. | [CAT 320 photo set](https://www.deltaheavymachinery.com/en/stock/e05928/) |
| Shipping | Published by GlobalMachEx | Unverified | Responsive 720 px, 1440 px and 1920 px WebP with CSS crop. | [Excavators lined up beside a cargo ship](https://img.globalmachex.com/u_file/2605/20/content-intake/image_479b2722-ykUKpFn7CLl.png) |

<details>
<summary>Homepage hero restoration prompt</summary>

Restoration and upscaling ONLY of the attached exact photograph, for the English website hero. Preserve the entire 3:2 frame and every composition element: dawn sky and clouds, the low viewpoint, all haul trucks and their exact locations and geometry, foreground wheel and stairways, existing CAT badges and the numerals exactly as shown, ground and horizon. Preserve the natural warmth, colors and contrast of the original. Enhance perceived clarity of fine real metal edges, railings and tire tread, clean up JPEG artifacts and harsh chroma noise, keep sky gradients natural. Use the highest useful resolution in a landscape 3:2 aspect ratio. Keep photographer's framing, lighting and original scene. Preserve partial markings exactly. Avoid any added elements, new lettering, overly processed HDR, painterly texture, or artificial halos.

</details>

<details>
<summary>Homepage inspection photo restoration prompt</summary>

Conservative photo restoration and detail enhancement only. Restore this exact wide documentary photograph for a heavy equipment website. Preserve the framing and the full original wide approximately 2.07:1 composition, with the complete dump truck on the lower left and entire excavator on the upper right. Match the yellow Caterpillar excavator and the CAT 725 articulated dump truck exactly. Lock the boom, stick, hydraulic cylinders and hoses, quick coupler, downward-facing bucket, cutting edge and teeth, truck bed, visible tires, equipment markings, and the placement of the machinery to the input. Improve perceived sharpness on existing edges while reducing resampling softness and compression noise, with gentle natural daylight, realistic rock textures, and the original blue sky and colors. Keep the source photograph's technical geometry intact. Preserve all visible equipment labels with original text. No extra parts, new vehicles, artificial halos, HDR, or reframing.

</details>

<details>
<summary>Prompts for the previous inspection illustrations</summary>

**Homepage.** Photorealistic documentary photograph, landscape 3:2, for Iron Bridge Machinery's homepage inspection section. A machinery technician in credible plain dark navy workwear and safety boots uses an open rugged laptop on a small stable work stand next to an open side service panel on a used yellow tracked excavator in a gravel equipment yard. Natural working pose, attention on the laptop, laptop screen viewed obliquely with no legible text. Show the excavator cab, tracks and base of the boom so it is clearly a tracked excavator, and show the open service panel with believable dark hydraulic components. Focus on the midground and fit the technician, laptop and open panel together across the central 65% of the frame with breathing room around them. Ordinary diffused daylight, slightly dusty worn paint and boots, documentary realism. No logos, captions, glowing interfaces, handshakes or dramatic effects.

**Inspections page.** Photorealistic documentary landscape 3:2 photograph for an independent heavy equipment inspection page. A distinct, closer three-quarter view of a technician in plain navy workwear reviewing an open rugged laptop on a stable portable work stand beside the open service hatch of a weathered yellow used tracked excavator parked in a gravel yard. Technician in profile naturally looking at the laptop, hands realistically positioned, show the laptop's thick textured case and partially oblique screen with no legible readouts, the hatch framing hoses and mechanical components, and a section of steel track at the bottom for context. Keep all three key subjects in the central 70% of the shot, with room above and below. Ordinary soft yard daylight, muted natural colours and genuine wear. No logos, captions, glowing interfaces, dramatic lighting or handshakes.

</details>

Pexels permits commercial use and editing, with optional attribution. [Pexels License](https://www.pexels.com/license/)

The site self-hosts the Latin WOFF2 files for Barlow Condensed (700) and Instrument Sans (400–700) from Fontsource under the SIL Open Font License 1.1. The bundled notices are in `site/assets/fonts/`. [Barlow Condensed](https://fontsource.org/fonts/barlow-condensed) · [Instrument Sans](https://fontsource.org/fonts/instrument-sans)

The Thai page uses a self-hosted Thai subset of Noto Sans Thai (400–700), released under the SIL Open Font License 1.1. The licence notice is in `site/assets/fonts/`. The language switcher uses public-domain flag artwork from Wikimedia Commons. [Noto Sans Thai](https://fontsource.org/fonts/noto-sans-thai) · [UK flag](https://commons.wikimedia.org/wiki/File:Flag_of_the_United_Kingdom_(3-5).svg) · [Thai flag](https://commons.wikimedia.org/wiki/File:Flag_of_Thailand.svg)

The footer uses locally hosted Bootstrap Icons with Iron Bridge colours. The MIT licence is bundled in `site/assets/social/LICENSE.txt`. [Bootstrap Icons](https://icons.getbootstrap.com/)

## Before launch

- Approve the English wording, equipment categories, inspection examples and description of support for buyers in Thailand.
- Provision the enquiry mailbox, verify receipt through Resend, and confirm approved contact details and social or messaging URLs.
- Approve the logo and supply any original machinery, inspection detail or shipping photos to use, with permission to publish them. A portrait and a shareable inspection report can be added if supplied and approved.
- Review and approve the Thai wording before launch and confirm when to connect the production domain.
