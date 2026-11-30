#!/bin/sh
# GIT_ASKPASS: token git remote/config/loglarga yozilmaydi.
case "$1" in
  *Username*) printf '%s' "${GIT_USERNAME:-x-access-token}" ;;
  *Password*) printf '%s' "$GIT_TOKEN" ;;
esac
