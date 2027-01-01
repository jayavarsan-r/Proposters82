# Running the shop

For whoever prints and packs. Everything is at **your-shop/admin**, on a phone or a laptop.
To practise without real orders, run `npm run try:live` and open http://localhost:3100/admin.
It prints the login, and a link that shows the 6-digit code.

## Every day

Start at **Today**. Its four numbers are the day's work, from left to right. The orange one comes first.

1. **Need a reply.** The customer saved an order and should have sent you the WhatsApp message. When it is there,
   open the order and press **The message arrived**. Answer with the amount and the day.
2. **Check the payment.** Look into your UPI app first. Never trust a screenshot. Then press **Record a
   payment**. When everything is paid, the order is confirmed by itself.
3. **Print.** Open **Print**, choose the folder `print-files` on the laptop, and save the PDF. Print it at 100%,
   never "fit to page". Check one print, then press **They are printed**.
   An order with **Free gifts** has its surprises in the same plan: the shop chose them, so print and pack them like the rest.
4. **Pack and send.** The customer's address is under **Packing and courier**. **Copy address** takes it with the name and PIN
   code, for the label. Press **It is packed**. Write what packing and the courier cost you and the tracking number into the
   order, then press **The courier has it**. For a pickup, press **It is ready for pickup** and write to the customer.
   At the end, press **The customer has it**. From then on the days count until their photos are deleted.

An order can never skip payment: nothing reaches the printer before it is paid.

## When something is different

| What happened | What to do |
| --- | --- |
| No message came | Leave it. The order stays under "Awaiting message", and its photos are deleted by themselves |
| The customer sends the photos on WhatsApp | Open the order and add each photo to its print |
| They want a custom design | **Change the price**, add a proof of your design, and send it to them. Printing opens after **The customer approved it** |
| A print came damaged | Open the order, then **Change the stage**, then **Print it again, a print was damaged**. It costs the customer nothing |
| They send a photo of their wall | It gives ₹50 off their next order from ₹349. Open that order, **Change the price**, and type it as the discount. Ask them before you show the photo to anybody |
| They cancel | **Change the stage**, then **Cancel the order**. Pay the money back in your UPI app, then **Record a refund** |
| You typed a payment wrong | **Cross out** the wrong one and record the right one. Nothing is ever erased |
| Their photos are gone | They are deleted some days after delivery (Settings says how many). Ask the customer to send them again |

## Changing the shop

- **A new design:** Designs, then **Add designs**. Choose the print file. Look at the cut line, give it a title and a
  collection, and publish it. Put the same file into your `print-files` folder.
- **A new wall:** Walls (on a phone they are under Shop). Build it, look at the preview on your phone, and publish it. Old links keep
  showing the wall they were made for.
- **Split posters and wall collections:** Sets. **Prices by size** gives one price to all sets made of the same sheets, and a set's own page
  changes one alone. A set needs a price before you can publish it. To stop selling one, choose **Take out of the shop**. Do not delete it:
  its old orders need it.
- **Print files of sets:** on this computer, `npm run upload-catalogue -- --print-files` tells the planner which file belongs to each sheet. The
  files stay here. When the planner asks for them, choose your catalogue folder.
- **Prices, WhatsApp number, stall, texts:** Settings.
- **Offers:** Settings, **Offers**. An empty amount switches one off. Gifts are picked from posters whose print file the planner knows, so load
  the files of new designs under **Files**.
- **Then press "Update the shop"** once, after all changes. The pages need a few minutes. Orders use new
  prices at once.

Only add pictures that you may print and sell.

## Being found

- **A poster is found by its words.** Type the name of the person, the team or the series into its title or its search words. Four posters that
  name the same one get a page of their own, such as `/posters/virat-kohli`. Only names that are in `app/data/topics.ts` do: ask for a new one.
- People search for what we have little of. On 1 January 2027 only 2 posters named Ajith, 1 Dhanush and 3 Vadivelu.
- New posters show in search engines after “Update the shop”, and then it takes them days or weeks.
- A review is worth more than any text. Ask customers for one on your Google Business Profile, and for a photo of their wall. Never write one yourself.

## Every week

- **Money** shows what came in and what it cost. Below it you see how many people open a wall, put one into the bag and
  order.
- **Storage** shows whether the daily job ran and how full the store is. Download a backup now and then, and keep it private:
  it has names in it.

## When something is broken

- **The first screen shows a warning:** follow its link.
- **You cannot sign in:** after ten wrong tries, wait 15 minutes. For a lost authenticator app see `docs/live-setup.md`.
- **Customers cannot order:** the pages stay up without the database, and their bags are kept. Open the Supabase dashboard
  and look whether the project is paused.
