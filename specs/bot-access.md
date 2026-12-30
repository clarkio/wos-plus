# Asking for the chatbot

This describes what a streamer sees when they want **the chatbot** in their
channel, from the WoS+ bot page through asking for access.

The chatbot is an **invite-only beta**. Whether a channel has it is granted by
the maintainer by hand (see [README.md § Which channels have the
chatbot](README.md#which-channels-have-the-chatbot)). A streamer asks for it by
posting in the **#wos-plus** channel of the WoS+ Discord server and tagging
**@clarkio**. Until the grant is made, adding the chatbot through Twitch is
refused with a page titled "Bot Access Not Available".

Streamers were missing that requirement: many tried to add the chatbot, were
refused, and stopped there; others joined the Discord server but never posted.
These scenarios exist so the requirement is impossible to miss, both before a
streamer tries and after they are refused.

---

## Before a streamer tries to add the chatbot

### Scenario: the bot page says the chatbot needs approval

- **Given** a streamer opens the WoS+ bot page
- **When** they look at it, before reaching any button that adds the chatbot
- **Then** they are told the chatbot is an invite-only beta, that their channel
  needs approval first, and that they ask for it in #wos-plus on the WoS+
  Discord server

### Scenario: asking comes before adding

- **Given** a streamer is on the WoS+ bot page
- **When** they look for how to get the chatbot
- **Then** the first thing offered is to **request beta access**, and adding
  the chatbot is offered second, for streamers who are already approved

  The bot page's step-by-step guide starts with requesting access, then adding
  the chatbot, then the setup in their own chat.

---

## The request-access page

### Scenario: the steps to ask are spelled out

- **Given** a streamer opens the WoS+ request-access page
- **When** they read it
- **Then** they see, in order: join the WoS+ Discord server (with a link to
  it), open the #wos-plus channel, post a request tagging @clarkio, and add
  the chatbot once they are approved

  The page also says that joining the Discord server on its own does not send
  a request, because that is where many streamers stopped.

### Scenario: the request message is written for them

- **Given** a streamer on the request-access page
- **When** they enter their Twitch username
- **Then** the page shows a ready-to-post message that tags @clarkio, says
  they would like to try the chatbot beta, and names their Twitch channel

  The channel is written as a full link, starting with `https://`, because
  Discord shows a bare `twitch.tv/name` as plain text. The maintainer can then
  open the channel from the request with one click to review it.

### Scenario: an unusable username leaves a placeholder

- **Given** a streamer on the request-access page
- **When** the username box is empty, or holds something that could not be a
  Twitch username
- **Then** the message shows a placeholder where their channel goes, rather
  than a channel name that cannot be right

### Scenario: arriving from a refusal fills in the username

- **Given** a streamer whose attempt to add the chatbot was refused
- **When** they follow the link on the refusal page to the request-access page
- **Then** their Twitch username is already filled in, and so is the request
  message

### Scenario: copying the message

- **Given** a streamer on the request-access page, in a browser that lets
  WoS+ copy text for them
- **When** they press **Copy message**
- **Then** the message is copied and the page says so, telling them to paste
  it in #wos-plus; if copying fails, the page tells them to select the message
  and copy it themselves

### Scenario: the message is still usable without the copy button

- **Given** a browser where WoS+ cannot copy text for the streamer
- **When** they open the request-access page
- **Then** no copy button is shown, and the message is still on the page for
  them to select and copy by hand

### Scenario: making the tag reach the maintainer

- **Given** a streamer about to post their request in Discord
- **When** they read the request-access page
- **Then** they are told to pick clarkio from the list Discord shows as they
  type @clarkio, so the tag becomes a real mention that the maintainer is
  notified about

---

## After a refusal

### Scenario: the setup page points a refused streamer back to asking

- **Given** a streamer who tried to add the chatbot and was told "Bot Access
  Not Available"
- **When** they go to the WoS+ setup page for the chatbot
- **Then** it tells them their channel is not approved yet and links them to
  the request-access page

  The refusal page itself is shown by the chatbot, not by WoS+. It is set to
  list the same steps and link to the request-access page with the streamer's
  username filled in.
