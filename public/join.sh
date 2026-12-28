#!/bin/sh
# Race to Zero practice helper. Prints the puzzle to standard output.
# No downloads, installs, credentials or submissions.
printf '%s\n' 'Reorder rows 0–7 to minimise memory reads.
0=035 1=127 2=025 3=346 4=136 5=247 6=045 7=167
Read each row left to right. Start empty and keep the 3 most recently used distinct digits across rows. Count a read when a digit is absent. Return only the row numbers, each once. No tools.'
