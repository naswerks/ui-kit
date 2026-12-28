import { installJsdomStandIns } from '@naswerks/ui-kit/testing';

// The kit's own specs run on the stand-ins a host's specs use, so the stand-ins are proven by every run.
installJsdomStandIns();
