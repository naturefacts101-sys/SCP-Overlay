'use strict';

/* Help cards for every tab, menu and module window. The ? buttons open them. */

(function () {
  const HELP = {
    window: {
      title: 'Window buttons',
      sub: 'These buttons are in the top bar and work on every tab.',
      groups: [
        {
          title: 'Top right',
          rows: [
            ['?', 'Opens this help card for the tab you are on.'],
            ['Settings gear', 'Opens the Settings sections.'],
            ['Bar button', 'Shrinks the card to the thin top bar. It shows only when bar mode is on.'],
            ['<', 'Moves the window to the monitor on the left.'],
            ['>', 'Moves the window to the monitor on the right.'],
            ['Pin', 'Keeps the window above other windows. Click it again to stop.'],
            ['Fullscreen', 'Makes the window fill the screen with no frame or title bar. Press F11 or click it again to leave. Esc also leaves fullscreen. It is off in bar mode.'],
            ['–', 'Minimizes the window.'],
            ['× then Run in background', 'Hides the overlay. The tray menu or CTRL+ALT+M brings it back.'],
            ['× then Close completely', 'Quits the app. Timers and alarms stop.'],
          ],
        },
        {
          title: 'Top left and bottom',
          rows: [
            ['Badge (1 or 1/2)', 'Shows which monitor the window is on.'],
            ['CTRL+ALT+M', 'Shows or hides the overlay at any time.'],
            ['Settings ‹ Back', 'Goes back to the tool you used last, or to the Settings menu.'],
          ],
        },
      ],
    },

    hub: {
      title: 'Settings',
      sub: 'Pick a section. Every change saves on this device.',
      groups: [
        {
          title: 'Sections',
          rows: [
            ['Sound', 'Alert sounds, their length, and the hover and click ticks.'],
            ['Tones', 'Build your own alert tone and save it.'],
            ['Alerts', 'How strong each alert is, the popup card, and the fade-in.'],
            ['UI', 'Text size, transparency, motion, colors, icons and backups.'],
            ['Focus', 'What happens when the pointer leaves the overlay.'],
            ['Bar', 'Top bar mode, its modules, and detached windows.'],
            ['Backups', 'Saved copies, the keep count and the error log.'],
            ['Update', 'Your version, new versions on GitHub and the update log.'],
            ['‹ Back', 'Returns to the tool you used before Settings.'],
          ],
        },
      ],
    },

    timer: {
      title: 'Timer',
      sub: 'Each timer runs on its own.',
      groups: [
        {
          title: 'Set a timer',
          rows: [
            ['5 / 25 / 45 / 60 MIN', 'Fills the H, M and S fields with that many minutes.'],
            ['H / M / S', 'Hours, minutes and seconds for the next timer.'],
            ['SET', 'Keeps the H, M and S values as your duration.'],
            ['Alert note', 'The words shown when the timer ends. For example: "Pasta is ready".'],
            ['Urgency', 'Mild is a small card. Alert adds a red edge and a louder tone. RED ALERT fills the screen.'],
            ['Sound', 'The tone for the next timer.'],
            ['Repeat', 'Runs the timer again when it ends, 2× to 20×.'],
            ['Break between rounds', 'Shown when Repeat is more than once. Minutes between rounds; 0 runs rounds back to back.'],
            ['Start timer', 'Starts one timer with this duration, note, urgency and sound.'],
            ['Clear finished', 'Removes every timer that is at zero.'],
          ],
        },
        {
          title: 'Each timer row',
          rows: [
            ['Time and state', 'Time left, and RUNNING, PAUSED, BREAK, BREAK PAUSED or DONE. A running timer also shows "ends 14:35".'],
            ['Pause / Resume', 'Pauses a running timer, or starts a paused timer again.'],
            ['+1 / +5', 'Adds one or five minutes to this timer.'],
            ['Copy', 'Makes a second timer with the same settings.'],
            ['Pin', 'Keeps this timer at the top of the list.'],
            ['Reset', 'Puts the timer back to its full duration and stops it.'],
            ['Delete / Undo', 'Deletes this timer. An Undo bar at the bottom puts it back at once with its time and options.'],
            ['Options', 'Opens the urgency, sound and follow-up timer pickers for this one timer. A follow-up timer starts by itself when this timer ends.'],
            ['Break rounds', 'With a break set, a finished round starts the break, then the next round starts by itself with an alert.'],
            ['Progress line', 'Shows how much time is left, as a bar.'],
          ],
        },
      ],
    },

    alarm: {
      title: 'Alarms',
      sub: 'An alarm rings every day at the time you set.',
      groups: [
        {
          title: 'Add an alarm',
          rows: [
            ['Time', 'The time of day it rings, every day.'],
            ['Name', 'A short name, for example "Medication".'],
            ['Note', 'The words shown on the alert card.'],
            ['Urgency', 'Mild, Alert or RED ALERT, the same as for timers.'],
            ['Sound', 'The tone for new alarms.'],
            ['Add alarm', 'Saves the alarm and turns it on.'],
            ['Late ring', 'If a check runs late, the alarm still rings up to 3 minutes after its time.'],
          ],
        },
        {
          title: 'Each alarm row',
          rows: [
            ['Switch', 'Turns the alarm on or off. It keeps its time and settings.'],
            ['×', 'Deletes the alarm.'],
            ['Time (Options)', 'Changes the alarm time in place. A bad time is refused and the old time stays.'],
            ['Urgency and sound', 'Changes the alert for this one alarm.'],
          ],
        },
      ],
    },

    stopwatch: {
      title: 'Stopwatch',
      sub: 'Counts up. Laps and past runs are kept.',
      groups: [
        {
          title: 'Buttons',
          rows: [
            ['Start / Pause', 'Starts counting, or pauses it. Start again to continue.'],
            ['Lap', 'Saves the current time to the lap list and keeps counting.'],
            ['Reset', 'Stops at zero and saves the run to History. An Undo bar brings the run and its laps back and removes that saved run.'],
            ['Clear (History)', 'Deletes all saved runs.'],
            ['Target time (min)', 'Optional goal in minutes. The readout shows "02:15 left" before it and "+01:00 over" after it. 0 means no target.'],
          ],
        },
        {
          title: 'Settings below',
          rows: [
            ['When the stopwatch starts', 'Do nothing, minimize the overlay, or make it click-through.'],
            ['Start / stop hotkey', 'Click it, then press the keys you want. Reset puts CTRL+ALT+S back.'],
            ['Works while hidden', 'The hotkey also works when the overlay is minimized or click-through.'],
          ],
        },
      ],
    },

    reminders: {
      title: 'Reminders',
      sub: 'A reminder is a note with a time. It can repeat.',
      groups: [
        {
          title: 'Add a reminder',
          rows: [
            ['What should I remember?', 'The text of the reminder.'],
            ['Date and time', 'When it should show.'],
            ['Or type a date', 'Type words like "tomorrow 9am", "fri 18:00", "in 3 days" or "dec 25 9:30" to fill the date field.'],
            ['Paste several reminders', 'Add many at once, one per line: task | YYYY-MM-DD HH:MM | daily. Repeat is optional; bad lines are skipped.'],
            ['Repeat', 'Once, daily, weekly, every 2 weeks, monthly, or your own days.'],
            ['Delivery', 'At the set time, or after your first click or key press when you come back.'],
            ['Urgency and sound', 'The alert style and tone for this reminder.'],
            ['Days of the week', 'Pick the days for a custom repeat.'],
            ['Every Fri / Wed + Thu / Mon–Fri / Weekend', 'Fills the day list for you.'],
            ['Calendar', 'Pick days of the month for a monthly repeat.'],
            ['Add reminder', 'Saves the reminder and turns it on.'],
          ],
        },
        {
          title: 'Each reminder row',
          rows: [
            ['Circle', 'Marks the reminder done, or not done.'],
            ['×', 'Deletes the reminder.'],
            ['Urgency and sound', 'Changes the alert for this one reminder.'],
            ['Overdue', 'The time passed and it is not done yet.'],
          ],
        },
        {
          title: 'Away mode',
          rows: [
            ['Away after no input for X hours', 'After this much time with no mouse or key input, you count as away.'],
            ['Reminders set to on return', 'They wait and show when you come back.'],
          ],
        },
      ],
    },

    calc: {
      title: 'Calc',
      sub: 'Do the math and add lines to a sheet. Totals group by note.',
      groups: [
        {
          title: 'Calculator mode',
          rows: [
            ['Simple', 'Its own calculator: the display, the keys and the answer only. No variables, no lists, no game tools.'],
            ['Simple lines', 'Simple mode keeps its own lines. In depth lines stay apart from them.'],
            ['= and Enter in Simple', 'Saves the line to the Simple list. Then you can sort it out from there.'],
            ['In depth', 'Everything: variables, build plan, sheet, saved sheets and game tools.'],
            ['The switch', 'The two buttons at the top of the calculator, or Alt+M. Each mode keeps its own saved set-up.'],
            ['Alt+M', 'Switches between Simple and In depth.'],
          ],
        },
        {
          title: 'The display',
          rows: [
            ['Input line', 'Type a sum here. The answer shows below as you type.'],
            ['Copy', 'Copies the answer. It shows "Copied" when it worked.'],
            ['Paste many lines', 'Paste lines into the input. A preview list appears. Use Add all or Cancel.'],
          ],
        },
        {
          title: 'Keys: numbers and symbols',
          rows: [
            ['0 to 9 and .', 'Numbers and the decimal point.'],
            ['( )', 'Brackets. Work inside them goes first.'],
            ['+ − × ÷', 'Add, subtract, multiply, divide.'],
            ['^', 'Power. 2^5 = 32.'],
            ['%', 'Percent, the Windows way. 200+10% = 220, 200×10% = 20, 200÷10% = 2000, 10% alone = 0.1.'],
            ['mod', 'The rest after a whole division. 10 mod 3 = 1.'],
            ['x²', 'The number times itself. 5 x² = 25.'],
            ['√', 'Square root. √81 = 9.'],
            ['π', '3.14159… Use it like a number.'],
            ['e', '2.71828… Use it like a number.'],
            ['n!', 'Factorial. 5! = 120. It works for whole numbers from 0 to 170.'],
            ['1/x', 'One divided by the number. 4 gives 0.25.'],
            ['sin cos tan', 'Sine, cosine and tangent, in radians.'],
            ['log', 'Log base 10. log(1000) = 3.'],
            ['ln', 'Natural log. ln(e) = 1.'],
            ['abs', 'The value without its minus sign. abs(-7) = 7.'],
            ['Σ', 'A sum of a run of numbers. sum(1,5,n) adds n from 1 to 5 and gives 15.'],
            ['=', 'Reads the line again and shows the answer.'],
            ['C', 'Clears the input line. It does not touch the sheet.'],
            ['⌫', 'Deletes the last character in the input line.'],
          ],
        },
        {
          title: 'Math words',
          sub: 'Type sums in words. The same words work in the command palette (Ctrl+K).',
          rows: [
            ['Number words', 'half of fifty = 25. two hundred and five = 205. twenty-five = 25. three point five = 3.5. Whole numbers can be written in words, up to trillions.'],
            ['Fractions', 'half of 80 = 40. quarter of 80 = 20. a third of 90 = 30. three quarters of 80 = 60. Use half, third, quarter, fourth, fifth up to tenth.'],
            ['Percent', 'fifteen percent of 200 = 30. 15% of 200 = 30. 20% off 80 = 64. 20% on 50 = 60. 20% off of 80 also works.'],
            ['Plus, minus, times, divide', '50 plus 50 = 100. 50 minus 10 = 40. 50 times 2 = 100. 50 multiplied by 2 = 100. 50 divided by 2 = 25. 50 over 2 = 25.'],
            ['Double and half', 'double 12 = 24. triple 7 = 21. quadruple 5 = 20. twice 9 = 18. double of 12 = 24. half 50 = 25.'],
            ['Powers and roots', '5 squared = 25. 2 cubed = 8. 2 to the power of 5 = 32. square root of 9 = 3. cube root of 27 = 3. sqrt 9 = 3.'],
            ['What is …?', 'Start with what is, how much is or calculate. The question mark at the end is fine. what is fifteen percent of 200? = 30.'],
            ['Order', 'A phrase at the start takes the whole rest: half of 50 + 10 = 30 (half of 60). After an operator it works on the next number only: 10 + half of 50 = 35, 10 + 15% of 200 = 40. Use brackets to be sure: half of (50 + 10).'],
          ],
        },
        {
          title: 'Add a line',
          rows: [
            ['Note', 'A name for the line, for example "Pipes needed". Lines with the same note are added together.'],
            ['Add to sheet', 'Adds the answer to the sheet with the note. Enter does the same.'],
          ],
        },
        {
          title: 'Variables',
          rows: [
            ['a = 12 then Add', 'Saves a variable. You can use it in later lines, for example a*3.'],
            ['Name box', 'Type a new name to rename the variable. Press Enter or click away to keep it.'],
            ['Value box', 'Change the sum or the number. The value and the totals update.'],
            ['Right value', 'The value the variable has now.'],
            ['+', 'Puts the variable into the input line.'],
            ['Copy CSV', 'Copies the variables as name,value lines for a spreadsheet.'],
            ['×', 'Deletes the variable.'],
          ],
        },
        {
          title: 'Build plan',
          sub: 'Use it for costs per building. Make a = pipes, b = rope, then pick a and b. Move the slider to see the cost for more buildings.',
          rows: [
            ['Slider', 'The number of buildings. Every picked cost is multiplied by it.'],
            ['Number box', 'The exact number of buildings, up to 1000.'],
            ['Cost chips', 'Click a variable to count it, or to stop counting it. The plan holds 12 costs.'],
            ['The list', 'Each cost times the number of buildings. The last line is the total.'],
            ['Send to a checklist', 'Makes a new list in the Checklist tab, with one item for each cost.'],
          ],
        },
        {
          title: 'Sheet',
          rows: [
            ['Line ×', 'Removes that line from the sheet.'],
            ['Copy', 'Copies the whole sheet, with the totals, as text.'],
            ['Clear', 'Empties the sheet. You can get it back with Undo.'],
            ['Undo', 'Brings the sheet back after Clear.'],
            ['Total', 'The sum of all lines with the same note.'],
            ['Sheet name', 'A name for this sheet.'],
            ['Save sheet', 'Saves the sheet under that name.'],
            ['Saved sheets: Load', 'Puts the saved lines back on the sheet.'],
            ['Saved sheets: ×', 'Deletes the saved sheet.'],
            ['Search saved sheets', 'Shows saved sheets that match the words you type.'],
          ],
        },
        {
          title: 'Game tools',
          sub: 'Click Game tools to open this area. Click it again to close it.',
          rows: [
            ['Game tools bar', 'The folded row above Stack size. It holds the stacks and the enchant ladder.'],
            ['Stack size', 'How many items fit in one stack, for example 64.'],
            ['Amount', 'How many items you have. The line below shows the stacks and the rest.'],
            ['Make level', 'The enchant level you want to build.'],
            ['Start level', 'The level of the books you already have. Level 1 books, level 5 books, any level.'],
            ['Books you have', 'How many books you have at the start level.'],
            ['Input layout', 'Make level and Start level sit side by side. Books you have gets its own line, so nothing is cramped.'],
            ['Needs line', 'How many start-level books the target takes. Level 7 from level 5 takes 4 level 5 books.'],
            ['Warning line', 'The needs line turns amber when your start level is above the level you want to make.'],
            ['You can make line', 'What your books make, plus the books left over.'],
            ['Ladder', 'The highest levels your left-over books can make, highest first. 1 level 40, 1 level 32, 1 level 15, and so on.'],
            ['Merge A and Merge B', 'Two levels you merge. Two equal levels go up by one. Two different levels keep the higher one.'],
          ],
        },
      ],
    },

    check: {
      title: 'Checklist',
      sub: 'Simple checklists and crafting trees with raw materials.',
      groups: [
        {
          title: 'List tabs and fields',
          rows: [
            ['+ Checklist', 'Makes a new simple checklist with tick boxes.'],
            ['+ Tree', 'Makes a crafting tree: a target and its ingredients.'],
            ['List tabs', 'Switch between your lists.'],
            ['Title', 'The name of the list. It shows on the tab.'],
            ['Header', 'A second line for a site, project or goal.'],
            ['Notes', 'Free text for this list.'],
          ],
        },
        {
          title: 'Simple checklist',
          rows: [
            ['Progress', 'How many items are done.'],
            ['Box', 'Marks an item done or not done.'],
            ['×', 'Deletes the item.'],
            ['Add an item +', 'Adds the words you typed as a new item. It goes in the main item list.'],
            ['Before items / After items', 'Picks where the zones sit: before the main item list, or after it. Each list keeps its own choice.'],
            ['+ Zone', 'Makes a zone with its own colour, name and notes. Use a yellow zone for building A and a blue zone for building B.'],
            ['Zone name', 'The title of the zone. Type a new name and click away.'],
            ['Colour box', 'Picks the colour of the zone: yellow, blue, green, red, purple, orange or teal.'],
            ['Zone notes', 'Free text for that zone. Every zone keeps its own notes.'],
            ['Zone ×', 'Deletes the zone. Its items move to the main item list.'],
            ['Add to this zone +', 'Adds an item inside that zone.'],
            ['Zone count', 'How many items in the zone are done.'],
            ['Colour picker', 'The small colour box opens any colour. The list next to it keeps the named colours.'],
            ['Drag an item', 'Drag an item onto another zone to move it there. Drop it on the main item list to take it out.'],
            ['Drag a zone', 'Drag the small grip at the left of a zone onto another zone. The zone you drag goes above that one.'],
            ['Fold button', 'Hides the items and the add box of a zone. The name, colour, notes and count stay.'],
            ['Copy a zone', 'Copies the zone name, its notes and its items as text.'],
          ],
        },
        {
          title: 'Crafting tree',
          rows: [
            ['▾ / ▸', 'Opens or closes the ingredients of an item.'],
            ['Box', 'Marks the item as made or gathered.'],
            ['Name', 'Click the name to open or close its ingredients too.'],
            ['× qty', 'How many of the item you need.'],
            ['+ on a row', 'Adds an ingredient under that item. Type a name and an amount, then Add.'],
            ['× on a row', 'Deletes the item and its ingredients.'],
            ['Target name + amount', 'Add the thing you want to craft. Add target.'],
            ['Raw materials', 'Every item at the end of the tree, with the total amount. Tick these off as you gather them.'],
            ['Raw totals', 'The header sums each raw material for the whole tree.'],
          ],
        },
        {
          title: 'Save and remove',
          rows: [
            ['Save a copy', 'Saves a copy named "… copy". Open it later from Saved copies.'],
            ['Delete list', 'Deletes the open list.'],
            ['Saved copies', 'Open a copy, or × to delete it.'],
          ],
        },
        {
          title: 'Saved lists (clean)',
          sub: 'A saved list keeps the look of the checklist, but only the tick boxes work.',
          rows: [
            ['Save to saved lists', 'Saves the open list with its header, zones, colours and notes. No text boxes or edit buttons stay.'],
            ['Open saved list', 'Shows the list you just saved in the Saved lists tab.'],
            ['Saved lists tab', 'Pick a saved list to tick items off. The list stays as it was saved.'],
            ['Zone order', 'A saved list keeps the order you picked: zones before the main items, or after them.'],
            ['Clear all ticks', 'Puts every tick back to empty. The saved words and notes stay.'],
            ['Delete saved list', 'Removes the saved list for good. The open checklist does not change.'],
          ],
        },
      ],
    },

    sound: {
      title: 'Sound',
      sub: 'The main sound for the whole overlay.',
      groups: [
        {
          title: 'Interface',
          rows: [
            ['Hover sounds', 'A quiet tick when the pointer moves over a control. Turn it off on its own.'],
            ['Click sounds', 'A short tick when you press a button or tab. Turn it off on its own.'],
          ],
        },
        {
          title: 'Alerts',
          rows: [
            ['Alert sound length', 'The alert plays until this many seconds pass, or until you dismiss it.'],
            ['Timer and alarm sound', 'The tone for timers and alarms.'],
            ['Reminder sound', 'The tone for reminders.'],
            ['Silence for 1 hour', 'Mutes one alert kind for an hour. Other kinds still ring.'],
            ['Notifications', 'Shows whether desktop notifications are allowed, with a button to ask.'],
          ],
        },
        {
          title: 'Do not disturb',
          rows: [
            ['30 min / 1 hour', 'Mutes app sounds and turns itself off when the time is up. The bell button in the title bar shows the time left.'],
            ['Turn off', 'Turns do not disturb off now. The bell button in the title bar also turns it on and off.'],
          ],
        },
      ],
    },

    tones: {
      title: 'Tones',
      sub: 'Build your own alarm sound, then pick it in Sound.',
      groups: [
        {
          title: 'Build a tone',
          rows: [
            ['Note row', 'Each box is one note. The notes play from left to right.'],
            ['Type', 'Soft, Square, Warm or Sharp. It changes the feel of the tone.'],
            ['Speed', 'Fast, Med or Slow. It changes the gap between notes.'],
            ['Tone name', 'The name it gets in the sound lists.'],
            ['Preview', 'Plays the tone now. Nothing is saved.'],
            ['Save tone', 'Saves the tone so you can pick it in Sound. When you edit a saved tone, the button says Update tone and changes that tone in place.'],
          ],
        },
        {
          title: 'Saved tones',
          rows: [
            ['Edit', 'Loads the saved tone back into the editor so you can change its notes, type, speed or name. Save it to update it.'],
            ['▶', 'Plays that saved tone.'],
            ['×', 'Deletes the tone. A timer or reminder that used it goes back to Standard.'],
          ],
        },
      ],
    },

    alerts: {
      title: 'Alerts',
      sub: 'How strong each alert is, and the popup card.',
      groups: [
        {
          title: 'Urgency',
          rows: [
            ['Timer / Alarm / Reminder', 'The default strength for each kind of alert.'],
            ['Test the timer alarm', 'Shows and plays a timer alert now, so you can check it.'],
          ],
        },
        {
          title: 'Popup card',
          rows: [
            ['Show a popup when time is up', 'The small card fades in on screen. It works when the overlay is hidden.'],
            ['Preview card', 'Shows a sample card now.'],
            ['Dismiss / Snooze on the card', 'Dismiss closes it. Snooze 5m or 15m brings it back later.'],
          ],
        },
        {
          title: 'Fade in before the end',
          rows: [
            ['Timer / Alarm switch', 'The card shows up early and fades in slowly.'],
            ['Start fading in', 'How many seconds before the end the card starts to show.'],
          ],
        },
      ],
    },

    ui: {
      title: 'UI',
      sub: 'Text size, transparency, colors, icons and backups.',
      groups: [
        {
          title: 'Look',
          rows: [
            ['Size', 'The text size inside the app, from 80% to 170%.'],
            ['Drawn icons', 'Use hand-drawn SCP-style icons instead of emoji.'],
            ['Undo beside a slider', 'Shows after you move a slider. Puts that slider back to its last value.'],
            ['Reset to 100%', 'Puts the text size back.'],
            ['Reset UI', 'Puts text size, transparency, motion, window and icon choices back to defaults.'],
            ['Animate the bar', 'The window slides between the bar and the open card.'],
            ['Hide animation', 'What plays before the overlay hides: the seal, a fade, a shrink, or nothing.'],
            ['Preview the hide', 'Plays the hide animation now. The window does not hide.'],
            ['Start in fullscreen', 'Opens Overlay in fullscreen when the app starts. Press F11 or Esc to leave.'],
            ['Background opacity', 'Lower values let the desktop show through.'],
            ['Accent / Background / Text', 'The three colors of the app.'],
            ['Reset colors', 'Puts the colors back to the default.'],
            ['My themes', 'Saves the three colors you have now as your own theme. Keeps the newest 8. Apply sets all three colors at once; × deletes a theme.'],
          ],
        },
        {
          title: 'Your data',
          rows: [
            ['Export backup', 'Saves a JSON file with your timers, alarms, reminders, checklists, calc sheets and settings.'],
            ['Import backup', 'Loads a backup file. It replaces all current data after you confirm.'],
          ],
        },
      ],
    },

    update: {
      title: 'Update',
      sub: 'Your version, new versions on GitHub and the update log.',
      groups: [
        {
          title: 'Versions',
          rows: [
            ['Installed', 'The version you have now.'],
            ['Latest on GitHub', 'The newest version GitHub reports. It shows "Not checked yet" until a check runs.'],
            ['Auto Check for Updates?', 'Turn the automatic check on or off. When it is on, the installed desktop app checks GitHub 12 seconds after it starts, then at the chosen interval. The interval can be 15 minutes to 7 days, or a custom number of minutes.'],
            ['Where files are stored', 'Lists the path of the Overlay program, the install folder, settings and app data, backups, note images, the error log and the update download. Items with a different path get their own row.'],
            ['Migrate data', 'Moves settings and app data, backups, note images, the error log and update downloads to a folder you choose, then restarts Overlay. Pick an empty folder or make a new one. The old files are removed after a full copy. The overlay program stays where it is. After a move, click Move back to default folder to put the data back.'],
            ['Portable app', 'The portable .exe does not update itself. Get a new installer from the Releases page.'],
          ],
        },
        {
          title: 'Update notice',
          rows: [
            ['Notice', 'Shows at the top of the app when a new version is available. Press Update to download it, or × to hide it. It comes back when the download is ready or a newer version shows up.'],
            ['Skip this version', 'Hides the notice for that exact version. The notice shows again for a newer version. Use Unskip version to bring it back.'],
            ['Retry download', 'Shows when a download fails. Asks GitHub again and starts the download.'],
          ],
        },
        {
          title: 'Actions',
          rows: [
            ['Check for updates', 'Asks GitHub for a newer version now.'],
            ['Download update', 'Shows when a new version is ready. The download runs in the background.'],
            ['Restart and install', 'Shows when the download is done. Closes Overlay, installs the new version and opens it again.'],
            ['Releases page', 'Opens the GitHub releases page, so you can download the installer by hand.'],
            ['Update log', 'A short history of checks, downloads, errors and installs on this device.'],
          ],
        },
      ],
    },

    focus: {
      title: 'Focus',
      sub: 'What the overlay does when the pointer leaves it.',
      groups: [
        {
          title: 'When it acts',
          rows: [
            ['Main overlay / Bar mode', 'Each mode keeps its own focus settings.'],
            ['Off', 'The overlay stays as it is.'],
            ['Dim', 'The window goes see-through and stops clicks. It comes back when you hover.'],
            ['Click-through', 'Clicks pass through the window. It still looks the same.'],
            ['Minimize', 'The window goes to the task bar.'],
            ['Hide', 'The overlay hides. The tray menu or CTRL+ALT+M brings it back.'],
            ['Wait before it acts', 'How long the pointer must be away before the action.'],
            ['Custom', 'Type an exact wait, from 0.5 to 3600 seconds, then press Set.'],
            ['Act at once in fullscreen apps', 'When another app is fullscreen, Overlay acts right away even if the pointer is over it. On the desktop, the pointer rule stays the same. On by default.'],
          ],
        },
        {
          title: 'Dim amount',
          rows: [
            ['Come back when I hover', 'Move the pointer over the overlay to make it full again. Turn it off to stay dim.'],
            ['Dim to', 'Sets the window to that opacity.'],
            ['Dim by', 'Lowers the current opacity by that amount.'],
            ['Dim to / Dim by buttons', 'Picks which of the two the dim uses.'],
          ],
        },
        {
          title: 'Bring it back',
          rows: [
            ['Restore keybind', 'Click it, then press the keys you want. Reset puts CTRL+ALT+O back.'],
            ['Try the action now', 'Runs the focus action at once, so you can see it.'],
            ['Tray menu', 'The tray also has "Bring back to full".'],
          ],
        },
      ],
    },

    bar: {
      title: 'Bar',
      sub: 'Turn the app into a thin bar at the top of the screen.',
      groups: [
        {
          title: 'Layout page',
          rows: [
            ['Layout / Presets', 'Two pages. Layout holds the bar controls. Presets holds the saved module sets.'],
            ['Use the top bar', 'Turns bar mode on or off. Alt+B also turns bar mode on or off from any tab.'],
            ['Alt+B', 'Turns bar mode on or off from any tab, including from inside the bar.'],
            ['Show the bar', 'Shrinks the window to the bar now.'],
            ['Leave bar mode', 'The button at the right end of the bar. It turns bar mode off.'],
            ['Bar buttons', 'Click one to open only that module. Drag a module onto another to reorder; drag it off the bar to detach it. This works when the bar is locked. When the bar is too narrow for all its buttons, they wrap onto more rows and the bar grows taller. The bar uses short names: Watch, Remind, Lists, Saved and Notes. Point at a button to see its full name.'],
            ['Lock the bar', 'Stops the seal from moving. Modules still drag off the bar.'],
            ['Drag a window back', 'Move a detached module window onto the bar. The bar shows a drop hint, then the module goes back.'],
          ],
        },
        {
          title: 'Presets page',
          rows: [
            ['Preset name', 'The name the set of modules gets.'],
            ['Save preset', 'Stores the modules that are on the bar now, and which modules are detached in their own windows.'],
            ['Load', 'Puts that set of modules back on the bar and restores its detached windows.'],
            ['×', 'Deletes the preset.'],
          ],
        },
        {
          title: 'Modules in the bar',
          rows: [
            ['‹ ›', 'Moves the module one place left or right. The bar keeps this order.'],
            ['⤴', 'Takes the module off the bar and gives it its own window.'],
            ['×', 'Removes the module from the bar.'],
            ['+ Timer and the other buttons', 'Puts a module back on the bar.'],
            ['Notes', 'Notes is a module you can put on the bar. The chip shows how many notes you have. Click it to open Notes in the card under the bar. Notes does not detach to its own window.'],
            ['Select all / None', 'Puts every module on the bar, or takes them all off.'],
          ],
        },
        {
          title: 'Detached modules',
          rows: [
            ['Detach Timer and the others', 'Gives that module its own window.'],
            ['Return', 'Puts the module back on the bar.'],
            ['Return all', 'Brings every detached module back to the bar.'],
            ['Gear in a module window', 'Sets that window opacity and what it does when it loses focus.'],
            ['× in a module window', 'Puts the module back on the bar.'],
          ],
        },
      ],
    },

    'mod-timer': {
      title: 'Timer window',
      sub: 'This window shows your timers only.',
      groups: [
        {
          title: 'Buttons',
          rows: [
            ['Minutes and seconds boxes', 'The length of the new timer.'],
            ['Start', 'Starts a timer with that length.'],
            ['❚❚ / ▶', 'Pauses or starts a timer.'],
            ['↺', 'Puts the timer back to its full length.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and what it does when it loses focus.'],
            ['×', 'Puts the timer back on the bar.'],
          ],
        },
      ],
    },

    'mod-alarm': {
      title: 'Alarm window',
      sub: 'This window shows your alarms only.',
      groups: [
        {
          title: 'Buttons',
          rows: [
            ['Time and Add', 'Adds a new alarm at that time.'],
            ['Switch', 'Turns an alarm on or off.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and focus action.'],
            ['×', 'Puts the alarm module back on the bar.'],
          ],
        },
      ],
    },

    'mod-stopwatch': {
      title: 'Stopwatch window',
      sub: 'This window shows the stopwatch only.',
      groups: [
        {
          title: 'Buttons',
          rows: [
            ['Start / Pause', 'Starts counting, or pauses it.'],
            ['Lap', 'Saves the time to the lap list.'],
            ['Reset', 'Stops at zero and saves the run to history.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and focus action.'],
            ['×', 'Puts the stopwatch back on the bar.'],
          ],
        },
      ],
    },

    'mod-reminders': {
      title: 'Reminders window',
      sub: 'This window shows your reminders only. Add reminders in the main card.',
      groups: [
        {
          title: 'Buttons',
          rows: [
            ['Circle', 'Marks a reminder done or not done.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and focus action.'],
            ['×', 'Puts the reminder module back on the bar.'],
          ],
        },
      ],
    },

    'mod-calc': {
      title: 'Calc window',
      sub: 'The same calculator as the main card, in its own window.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Keys and display', 'Full notes are under ? on the Calc tab in the main card.'],
            ['Copy / Copy sheet', 'Copies the answer, or the whole sheet.'],
            ['Simple / In depth', 'Simple hides the lists and the game tools. In depth shows all of them.'],
            ['Game tools bar', 'Click the folded Game tools row to open the stacks and the enchant ladder.'],
            ['Build plan', 'Pick costs, move the slider, and read the total for that many buildings.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and focus action.'],
            ['×', 'Puts the calculator back on the bar.'],
          ],
        },
      ],
    },

    'mod-check': {
      title: 'Checklist window',
      sub: 'The same checklist as the main card, in its own window.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Checklist', 'Full notes are under ? on the Checklist tab in the main card.'],
            ['Zones', 'Make a coloured zone to group items. Each zone keeps its own name, colour and notes.'],
            ['Before items / After items', 'Picks where the zones sit in a simple checklist. Each list keeps its own choice.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and focus action.'],
            ['×', 'Puts the lists back on the bar.'],
          ],
        },
      ],
    },

    stats: {
      title: 'Stats',
      sub: 'A live summary of your timers, focus runs, lists and notes.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Focus time', 'The total time of the stopwatch runs saved in history.'],
            ['Today', 'Your next alarm, timers running, reminders due today and checklist progress.'],
            ['Counters', 'How many timers finished, alarms rang, reminders were done and notes were added.'],
            ['Stopwatch', 'Saved runs, total time, best run, laps and day streak.'],
            ['Last 7 days', 'Saved stopwatch hours for each of the last 7 days.'],
            ['Library', 'How many notes, words, presets, lists, saved lists, calc lines and sheets you keep.'],
            ['Notes by folder', 'How many notes each folder holds.'],
            ['Export CSV', 'Saves the main counters as a spreadsheet file.'],
            ['Copy summary', 'Copies a short text summary of the stats.'],
          ],
        },
      ],
    },
    palette: {
      title: 'Command palette',
      sub: 'Press Ctrl+K to jump anywhere or run a common action.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Ctrl+K', 'Opens the command palette. Press it again or Esc to close it.'],
            ['Alt+1 … Alt+0', 'Opens a tool tab. Alt+1 is Timer, Alt+2 Alarm, then Stopwatch, Reminders, Calc, Checklist, Saved lists, Notes, Study and Alt+0 Stats.'],
            ['Alt+B', 'Turns bar mode on or off from any tab.'],
            ['Type', 'Filters tabs, settings pages, actions, checklists and notes.'],
            ['note: words', 'Makes a new note with those words as the title. Example: note: buy milk.'],
            ['timer 10 min for tea', 'Starts a timer with that note. Examples: timer 10 min for tea, 25m study, 1h 30m write report.'],
            ['Up / Down', 'Moves the highlight.'],
            ['Enter', 'Runs the highlighted item.'],
          ],
        },
      ],
    },
    savedcheck: {
      title: 'Saved lists',
      sub: 'Clean checklists with no edit buttons. Tick items off as you go.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Search saved lists', 'Shows only saved lists with that text.'],
            ['Tick an item', 'Marks it done in the clean view. It does not change the saved list.'],
            ['All saved lists', 'Shows every saved list again.'],
            ['Clear all ticks', 'Resets every tick in this saved list.'],
            ['Delete saved list', 'Removes this saved copy for good.'],
          ],
        },
      ],
    },
    notes: {
      title: 'Notes',
      sub: 'Folders, Markdown notes, images, links and a web view. Everything saves on this device.',
      groups: [
        {
          title: 'Card view',
          rows: [
            ['+ New note', 'Makes a note and opens the editor. Ctrl+Shift+N does the same from anywhere in Notes.'],
            ['+ Folder', 'Makes a folder. Folders hold notes and other folders.'],
            ['Big view', 'Opens the large Notes window with the folder tree on the left. This is where you edit notes.'],
            ['Read-only card', 'Card view shows notes clean and read-only by default, like a saved checklist. Links open with one click. Press Edit in Big view to change a note. To edit in the card again, open Notes settings (⚙) and turn off Read-only card view.'],
            ['Sort: Recent / A–Z', 'Switches the card list between recent edits and title order (A to Z).'],
            ['Compact', 'Makes cards tighter in the card list and on folder pages. Press it again to go back.'],
            ['⚙', 'Notes settings: button size (with Reset to Medium), export, count in file names, image format, browser paths and the preview test.'],
            ['Search notes', 'Shows only notes whose title or text has those words and marks the matching words in the list. Press Ctrl+F to jump to the search box; Esc clears it. The count shows shown / total notes while a search or folder filter is on.'],
            ['Folder chips', 'Big folder chips in a row. Click a folder chip to show its notes and a row of its subfolders below it. Click the chip again (or a chip that is already on) to go back to All notes. The small + on a folder chip makes a new note in that folder. Arrow keys, Home and End move between chips. All notes, Unfiled and No folder stay at the top. In a note editor, click a folder chip to move the note into that folder; delete the note from that folder to move it to No folder. Ctrl+Click a folder chip (or press Ctrl+Enter on it) to open its folder page instead.'],
            ['Folder button +', 'The + on a folder chip makes a new note in that folder in one click.'],
            ['Card folder name', 'Click the folder name under a note to show only notes in that folder. Hover it to see the full folder path.'],
            ['Folder page (Disambiguation)', 'Ctrl+Click a folder in the tree, or Ctrl+Click a folder chip, to open its folder page. Ctrl+Enter on a focused folder button does the same. It lists every note in that folder and its subfolders, grouped by subfolder. In the card it opens as a page that looks like a note, with a title, folder path and note list. Press Big view on that page for folder tools (new note here, export, colour). Use the breadcrumb or a subfolder button to open another folder page.'],
            ['Folder links', 'In a note, press Link, pick Folder page and choose a folder. The link opens that folder page and lists its notes. It stays in the card and does not switch to Big view. You can also type [[folder:Folder name|words]] or [[Folder name|words]] when no note has that title. Ctrl+Click the link while editing; in the read-only card or a saved (locked) note, one click opens it.'],
            ['Back button', 'After you click a link to a note or folder page, a small Back button appears at the top of the note or page. Click it to go back to the note or folder page you came from. After a web link, the button brings you back to the note you were reading.'],
            ['Export…', 'Opens the export dialog for that note: Markdown (.md), plain text (.txt), or a ZIP bundle (.zip) with the note, its images and working links. A folder exports from its folder page or ⇩ in the tree; Export notes… in Notes settings exports every note. The dialog shows the file name, file list or preview first. You can turn on the note count in file names in Notes settings.'],
            ['Star', 'Pins a note to the top of its list.'],
            ['× / Delete', 'Deletes a note from the card list, the folder page, the folder tree or the note header. A saved (locked) note cannot be deleted until you unlock it. Right after a delete, the Undo delete bar at the bottom puts the note (and its images) back for 8 seconds.'],
            ['⧉', 'Duplicate: makes a copy of a note from the card list, folder page or the ⧉ Copy button in the note header.'],
          ],
        },
        {
          title: 'Writing a note',
          rows: [
            ['Title', 'The name shown in lists, links and the web view.'],
            ['Save / Unlock', 'Save locks the note. A saved note is read-only, links open with one click, and Delete is off. Press Unlock to edit again. Ctrl+S also saves and locks an open note. In the read-only card, use Edit in Big view to unlock or change a note.'],
            ['Delete', 'The Delete button in the note header removes the note after you confirm. In a saved note it is off until you unlock. You can undo right after with Undo delete.'],
            ['Autosave', 'Edits save as you type. The meta line shows the live word count.'],
            ['Copy MD / Copy text', 'Copies the whole note as Markdown, or as plain text with no Markdown marks. Markdown links that jump inside the note become #anchors. A ⧉ Markdown button also appears when you hover a line or table to copy just that part.'],
            ['Text block', 'Click a line to edit it. Other lines show the formatted Markdown. Enter makes a new line, Esc stops editing.'],
            ['H1 H2 H3', 'Click a text box first, then press H1, H2 or H3 to make the line you are editing a heading (# Title, ## Title, ### Title). Click the same button again to turn it back into normal text. The Heading chip adds a new heading text box.'],
            ['A− A+', 'Click a text box first, then use A− or A+ to make all the text in it smaller or bigger: Small, Normal, Large, Extra large. The block bar shows the size when it is not Normal.'],
            ['B I S </>', 'Bold, italic, strikethrough and inline code for the selected words.'],
            ['Colour swatches', 'Highlighter boxes: yellow, green, blue, pink, orange. In Markdown: ==text== or ==green|text==.'],
            ['Link', 'Adds a web link, a link to another note, a folder page link, a link to a module tab, or a Jump link to a marker in the same note. If you selected words before opening Link, the label box starts with them. Pick which browser opens web links.'],
            ['Jump', 'Turns words into a link that jumps to a Jump marker in the same note. Select the words (for example “hidden”), press Jump, pick the marker and press Insert link. Jump links show with a dashed gold underline. Ctrl+Click a jump link while editing; in a saved note, one click jumps. A link to a missing marker shows red and tells you it was not found.'],
            ['Jump marker', 'A block that marks the place a Jump link goes to. Add it from the + Add block menu or the Jump marker chip, then type a name in its box. Copy link copies a ready jump link to paste into the text. In a saved note the marker shows as a flag and its name.'],
            ['? (cheat sheet)', 'Opens a small Markdown cheat sheet under the toolbar: headings, bold, tables, links, jump links and more. Press ? again or Esc to close it.'],
            ['Table', 'Builds a Markdown table with the rows and columns you pick.'],
            ['Tree', 'Builds an indented list with levels 1 to 6.'],
            ['Undo / Redo', 'Ctrl+Z undoes and Ctrl+Shift+Z or Ctrl+Y redoes changes in the note: typing, headings, text size, formatting, deleted or moved blocks, columns, images and drawings. The toolbar has Undo and Redo buttons too. In the drawing pads, Ctrl+Z undoes the last change (stroke, erase or Clear) and Ctrl+Shift+Z or Ctrl+Y redoes it; the pads also have Undo and Redo buttons.'],
            ['Confirm dialogs', 'Deleting a block, column, note or folder asks first in a themed dialog. Cancel is focused; Esc cancels. Block and column deletes can be undone with Ctrl+Z. A deleted note can be put back right away with Undo delete. Folder deletes cannot be undone.'],
            ['Ctrl+Click', 'Opens a link while you edit. In the read-only card or a saved (locked) note, one click opens it.'],
            ['Raw HTML', 'Typing HTML works. Pasted HTML is blocked until you press Allow HTML.'],
          ],
        },
        {
          title: 'Blocks',
          rows: [
            ['Add chips', 'The chips beside the note (above it in a small window): Text box, Heading, Image, Drawing, Jump marker, H line, V line, Zone and Row. Click a chip to add it at the end, or drag it into the note to drop it exactly where you want. You can drop chips into row columns and zones too.'],
            ['Jump marker block', 'Shows a flag, a name box and Copy link. Name it (for example “Hidden thing”); Copy link copies [name](overlay:jump/ID) so you can paste it in the text and change the words in brackets. The + Add block menu also has Jump marker.'],
            ['H line', 'A horizontal line across the note or column. Set the thickness from 1 to 32 in its hover bar. Lines sit edge to edge, so two lines and a V line touch and join.'],
            ['V line', 'Click it to make two columns split by a vertical line. Drag text, images or chips into the columns on each side (or use + Add block in a column). Drag the vertical line left or right to change the column widths; double-click the line to make the columns equal again. Drag a V line onto a Row to put a line between that row\'s columns. In a narrow window the columns stack and the line turns horizontal. To put text beside an existing image or drawing, use Text beside in its hover bar.'],
            ['Zone', 'A coloured box that holds its own blocks. Pick a swatch or use the colour picker.'],
            ['Row', 'Side-by-side columns with a drop area in each empty column. Hover a row and click the small Row ▾ button at its top right to open its tools (hovering the button also opens them): add up to 4 content columns, change a column width with − and +, remove one with ×, or add a vertical line with + V line (a row can have 4 content columns plus one V line). Columns stack when space is tight.'],
            ['Text beside', 'On an image or drawing hover bar: wraps it in a two-column row with a new text box on the right, so text sits beside the picture. Use Row ▾ to change the column widths.'],
            ['Hover bar', 'Hover a block to see its small bar at the top right: ↑ ↓ moves it, × deletes it (a themed dialog asks first when the block has content), and each block type adds its own controls. The bar hides while you type so it never covers your line.'],
            ['Crop', 'Crops an image. Drag the white box, then drag its corner to resize it.'],
            ['Draw on top', 'Draws on a separate layer over the image. The eraser removes only your strokes.'],
            ['Resize handle', 'Drag the small handle on the right edge of an image or drawing to change its width.'],
            ['Add block…', 'Inside a zone or column, adds a block in that container. You can also drag a chip into it.'],
          ],
        },
        {
          title: 'Big view, folders and the web',
          rows: [
            ['Back to card', 'Returns to the normal card.'],
            ['Fullscreen', 'The button next to Back to card, the window button, F11, or a double-click on OVERLAY at the top left fills the screen. In fullscreen the title bar slides away; move the pointer to the top edge to bring it back. A toast reminds you how to leave. Press F11 or Esc to leave. Settings → UI → Window has Start in fullscreen (off by default).'],
            ['Sidebar', '◧ hides the sidebar; the ☰ Sidebar button brings it back. Drag the thin divider between the sidebar and the note to resize it (200 to 560 px). Double-click the divider to reset, or focus it and use ← →. The width and hidden state are remembered.'],
            ['Collapse / Expand all', '⊟ collapses every folder in the tree; ⊞ opens them all again.'],
            ['Recent', 'The Recent list at the top of the sidebar shows the five notes you edited last. It hides while you search; click one to open it.'],
            ['Tree keys', 'Up and Down move between visible notes and folders in the tree; Home and End jump to the first and last.'],
            ['Sidebar search', 'Filters the tree to matching notes and shows Matching: shown of total. Ctrl+F focuses it; Esc clears it.'],
            ['Drag and drop', 'A hint line shows where a drag will land. Drag a note onto a folder to move it in. Drop a note onto another note to move it into that note\'s folder. Drag a note or folder to the bottom drop zone to move it to the top level. Hold Ctrl while you drag a note to copy it instead of moving it. Hover over a closed folder for half a second to open it during the drag. A folder that cannot take the drop turns red with a reason (a folder cannot go into itself or its own subfolder). The Undo move button in the sidebar footer puts the last moved note or folder back.'],
            ['Folder buttons', '+ makes a note in it, ⊞ makes a subfolder, ⤒ makes a new parent folder around it, ◐ picks a folder colour, ⇩ exports the folder (.md or .zip), ✎ renames it, × deletes it (its notes move up one level).'],
            ['Folder colour', '◐ in the tree or Colour… on a folder page picks a colour dot for that folder. It shows on folder chips, beside the folder in the tree and beside the title on its folder page; pick None to clear it.'],
            ['New parent folder', '⤒ on a folder asks for a name. It makes a new folder one level up and puts the old folder inside it. This nests a folder inside a new folder.'],
            ['Button size', 'Notes settings → Button size: Small, Medium (default) or Large, with Reset button size to Medium. It changes the size of buttons, folder rows, icons and chips in Notes, including the Big view sidebar and the card folder chips.'],
            ['Deep folders', 'Folders have no limit, but you get a warning after 5 levels deep.'],
            ['Folder export', 'Folder page → Export folder… or ⇩ in the tree exports that folder and its subfolders. Markdown makes one file; ZIP makes one file per note, a folder index page, an assets folder for images, and relative links that work between the files.'],
            ['Web view', 'Shows notes as dots, links as lines and top-level folders as coloured groups. Drag to move, scroll to zoom, click a dot to open its note.'],
          ],
        },
        {
          title: 'Images, links and backups',
          rows: [
            ['Image size warning', 'Images over 10 MB ask before they are added.'],
            ['Image format', 'Notes settings picks PNG (default), JPEG or WebP, with an option to convert added images.'],
            ['Browsers', 'Set the program path for Edge, Brave, Chrome or Firefox. Detect browsers finds them. Browse picks the program. Unset browsers use the default browser.'],
            ['Backups and export', 'Backup and export files include note images and drawings. Restore and import put them back.'],
            ['Preview test', 'Notes settings opens a separate Obsidian-style live preview test.'],
          ],
        },
      ],
    },

    backups: {
      title: 'Backups',
      sub: 'Saved copies of your data, the keep count and the error log.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Backups to keep', 'How many backup files stay on disk, from 1 to 20. Older ones are removed.'],
            ['Back up now', 'Saves a manual backup file right away.'],
            ['Open folder', 'Opens the backup folder in your file manager.'],
            ['Restore', 'Loads that backup. Your current data is saved as a backup first.'],
            ['Delete', 'Removes that backup file.'],
            ['Filter', 'Shows only manual, auto or before-import backups.'],
            ['App data', 'Shows how much app data is stored on this device.'],
            ['Hub dot', 'A small dot on the Backups card means no backup exists yet.'],
            ['Error log', 'Shows errors from this app. Clear log empties the file.'],
          ],
        },
      ],
    },

    'mod-savedcheck': {
      title: 'Saved lists window',
      sub: 'Clean saved lists, in their own window. Tick items off as you go.',
      groups: [
        {
          title: 'What each part does',
          rows: [
            ['Saved lists', 'Full notes are under ? on the Saved lists tab in the main card.'],
            ['Open / All saved lists', 'Opens one saved list, or goes back to the list of saved lists.'],
            ['Clear all ticks', 'Puts every tick back to empty. The saved words and notes stay.'],
            ['Delete saved list', 'Removes the saved list for good. The open checklist does not change.'],
            ['Zone order', 'Each saved list keeps the order it was saved with: zones before the main items, or after them.'],
            ['?', 'Shows this help.'],
            ['Gear', 'Sets this window opacity and focus action.'],
            ['×', 'Puts the saved lists back on the bar.'],
          ],
        },
      ],
    },
  };

  const esc = (value) =>
    String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  let modal = null;
  let currentData = null;

  function close() {
    if (modal) modal.hidden = true;
  }

  function helpPlainText(data) {
    const lines = [data.title];
    if (data.sub) lines.push(data.sub);
    data.groups.forEach((group) => {
      lines.push('', `[${group.title}]`);
      if (group.sub) lines.push(group.sub);
      group.rows.forEach(([term, text]) => lines.push(`${term}: ${text}`));
    });
    return lines.join('\n');
  }

  async function copyHelp(btn) {
    if (!currentData) return;
    const text = helpPlainText(currentData);
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (err) {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (err) {
        ok = false;
      }
    }
    if (!btn) return;
    const label = ok ? 'Copied' : 'Could not copy';
    btn.textContent = label;
    setTimeout(() => {
      btn.textContent = 'Copy';
    }, 1500);
  }

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'help-back';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="help-card" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
        <div class="help-head">
          <span class="help-title" id="helpTitle">Help</span>
          <button type="button" class="help-copy btn slim" title="Copy this help section as text">Copy</button>
          <button type="button" class="help-x" title="Close help" aria-label="Close help">×</button>
        </div>
        <div class="help-body"></div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });
    modal.querySelector('.help-x').addEventListener('click', close);
    modal.querySelector('.help-copy').addEventListener('click', (event) => copyHelp(event.currentTarget));
    return modal;
  }

  function open(key) {
    const data = Object.prototype.hasOwnProperty.call(HELP, key) ? HELP[key] : null;
    if (!data) return;
    currentData = data;
    const card = ensureModal();
    card.querySelector('.help-title').textContent = data.title;
    const body = card.querySelector('.help-body');
    const fmt = (value) => {
      if (window.OverlayOverhaul && typeof OverlayOverhaul.decorateShortcutText === 'function') {
        try {
          return OverlayOverhaul.decorateShortcutText(String(value == null ? '' : value));
        } catch (err) {
          return esc(value);
        }
      }
      return esc(value);
    };
    const groups = data.groups
      .map(
        (group) => `
        <div class="help-group">
          <div class="help-gtitle">${esc(group.title)}</div>
          ${group.sub ? `<p class="help-sub">${esc(group.sub)}</p>` : ''}
          <dl class="help-list">
            ${group.rows.map(([term, text]) => `<dt>${fmt(term)}</dt><dd>${fmt(text)}</dd>`).join('')}
          </dl>
        </div>`
      )
      .join('');
    body.innerHTML = `<div class="help-search-row"><input class="help-search" type="search" maxlength="60" placeholder="Search this help section…" aria-label="Search this help section" autocomplete="off" /><span class="help-count"></span></div>${data.sub ? `<p class="help-sub">${esc(data.sub)}</p>` : ''}${groups}<p class="help-none" hidden>No help rows match those words.</p>`;
    const search = body.querySelector('.help-search');
    const count = body.querySelector('.help-count');
    const none = body.querySelector('.help-none');
    const applyFilter = () => {
      const q = search.value.trim().toLowerCase();
      let total = 0;
      let shown = 0;
      body.querySelectorAll('.help-group').forEach((group) => {
        const titleEl = group.querySelector('.help-gtitle');
        const titleHit = Boolean(q && titleEl && titleEl.textContent.toLowerCase().includes(q));
        let groupShown = 0;
        group.querySelectorAll('.help-list > dt').forEach((dt) => {
          const dd = dt.nextElementSibling && dt.nextElementSibling.tagName === 'DD' ? dt.nextElementSibling : null;
          total += 1;
          const hit = !q || titleHit || `${dt.textContent} ${dd ? dd.textContent : ''}`.toLowerCase().includes(q);
          dt.hidden = !hit;
          if (dd) dd.hidden = !hit;
          if (hit) {
            shown += 1;
            groupShown += 1;
          }
        });
        group.hidden = groupShown === 0;
      });
      const topSub = body.querySelector(':scope > .help-sub');
      if (topSub) topSub.hidden = Boolean(q) && shown === 0;
      if (count) count.textContent = q ? `${shown} of ${total} rows` : `${total} rows`;
      if (none) none.hidden = !q || shown > 0;
    };
    search.addEventListener('input', applyFilter);
    applyFilter();
    body.scrollTop = 0;
    card.hidden = false;
    const closeBtn = card.querySelector('.help-x');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  document.addEventListener('click', (event) => {
    const btn = event.target.closest ? event.target.closest('[data-help]') : null;
    if (!btn) return;
    event.preventDefault();
    open(btn.dataset.help);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      event.preventDefault();
      close();
    }
  });

  const moduleButton = document.getElementById('modHelp');
  if (moduleButton) {
    const api = window.overlayModule;
    moduleButton.dataset.help = `mod-${api && api.id ? api.id : 'timer'}`;
  }

  window.Help = { open, close, keys: Object.keys(HELP) };
})();
