import { forwardRef, useState } from 'react';
import clsx from 'clsx';
import {
  alpha,
  Badge,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogContentText,
  Divider,
  Grid,
  IconButton,
  Link,
  makeStyles,
  Slide,
  Tooltip,
  Typography,
  useMediaQuery
} from '@material-ui/core';
import {
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteOutlineIcon,
  Today as ScheduleIcon,
  WatchLater as WatchLaterIcon,
  WatchLaterOutlined as WatchLaterOutlineIcon,
} from '@material-ui/icons/';
import { AvatarGroup } from '@material-ui/lab';
import Image from 'next/image';
import API, { graphqlOperation } from '@aws-amplify/api';
import { updateReview } from '../src/graphql/mutations';
import UserAvatar from './UserAvatar';
import StarButtons from './StarButtons';
import ThirdPartyRating from './ThirdPartyRating';
import { ShowType, Width } from '../src/model';
import JustWatchIcon from '../resources/images/justWatch.svg';
import ImdbIcon from '../resources/images/imdb.svg';
import RtFreshIcon from '../resources/images/rt.svg';
import RtRottenIcon from '../resources/images/rt-rotten.svg';
import PlexIcon from '../resources/images/plex.svg';
import { renderProviderLogo } from '../resources/data/providers';

const avatarSize = 33;

function buildBackdropUrl(width) {
  return ({ backgroundImg: img }) => `url(${width ? img?.replace(Width.BACKDROP_LARGE, width) : img})`;
}

const useStyles = makeStyles((theme) => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    '& .MuiPaper-root': {
      backgroundColor: 'rgba(0, 0, 0, 0.06)',
    }
  },
  backdrop: {
    '&:before': {
      content: '""',
      [theme.breakpoints.down(Width.BACKDROP_SMALL + 1)]: {
        backgroundImage: buildBackdropUrl(Width.BACKDROP_SMALL),
      },
      [theme.breakpoints.up(Width.BACKDROP_SMALL + 1)]: {
        backgroundImage: buildBackdropUrl(Width.BACKDROP_MEDIUM),
      },
      [theme.breakpoints.up(Width.BACKDROP_MEDIUM + 1)]: {
        backgroundImage: buildBackdropUrl(),
      },
      backgroundSize: 'cover',
      position: 'absolute',
      inset: 0,
      opacity: 0.7,
    }
  },
  year: {
    paddingLeft: 3
  },
  badge: {
    userSelect: 'none',
    border: '2px solid transparent'
  },
  avatarGroup: {
    '& > .MuiAvatar-root': {
      width: avatarSize,
      height: avatarSize,
      marginTop: 2,
      marginLeft: -4,
      fontSize: 14,
      color: theme.palette.text.primary
    }
  },
  content: {
    padding: '20px 24px',
    [theme.breakpoints.down(600)]: {
      padding: '16px 16px 10vh'
    },
    [theme.breakpoints.down(700)]: {
      '@media (max-height: 700px)': {
        paddingBottom: '6vh'
      }
    }
  },
  leftColumn: {
    minWidth: 0
  },
  desktopPoster: {
    lineHeight: 0
  },
  mobileDialog: {
    '& .MuiDialog-container': {
      alignItems: 'flex-end',
      padding: 0
    },
    '& .MuiDialog-scrollPaper': {
      alignItems: 'flex-end',
      padding: 0
    },
    '& .MuiDialog-paper': {
      margin: 0,
      width: '100vw',
      minWidth: '100vw',
      maxWidth: '100vw',
      height: 'auto',
      maxHeight: '84vh',
      borderRadius: '12px 12px 0 0',
      boxSizing: 'border-box'
    }
  },
  mobileHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    width: '100%',
    gap: 12,
    marginBottom: 8
  },
  mobilePoster: {
    width: 84,
    height: 126,
    flexShrink: 0,
    position: 'relative',
    borderRadius: 4,
    overflow: 'hidden',
    lineHeight: 0
  },
  mobileMeta: {
    minWidth: 0,
    flex: 1,
    display: 'flex',
    flexDirection: 'column'
  },
  mobileMetaTop: {
    display: 'flex',
    alignItems: 'center'
  },
  mobileScheduleButton: {
    position: 'static',
    marginLeft: 'auto',
    padding: 6
  },
  mobileActions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    minWidth: 0,
    padding: '8px 0',
    margin: '8px 0',
    borderTop: '1px solid rgba(255, 255, 255, 0.10)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.10)'
  },
  avatarDivider: {
    borderLeft: '1px solid rgba(255, 255, 255, 0.12)',
    padding: '0 12px'
  },
  showDesc: {
    marginTop: 12,
    maxHeight: 150,
    overflowY: 'auto',
    [theme.breakpoints.down(600)]: {
      margin: '24px 0'
    }
  },
  streamingSitesContainer: {
    alignItems: 'center',
    marginTop: 0,
    maxWidth: 328,
    [theme.breakpoints.down(600)]: {
      marginTop: 18,
      marginBottom: 4,
      maxWidth: '100%'
    }
  },
  streamingSitesLabel: {
    fontSize: '0.9rem',
    lineHeight: '1em',
    whiteSpace: 'nowrap'
  },
  streamingSitesLabelContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 4
  },
  toggleButtonsContainer: {
    display: 'flex',
    justifyContent: 'space-evenly',
    paddingTop: 10
  },
  providerLogosContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    [theme.breakpoints.down(600)]: {
      justifyContent: 'flex-start',
      gap: 32,
      marginTop: 8
    }
  },
  singleProvider: {
    justifyContent: 'center',
    [theme.breakpoints.down(600)]: {
      justifyContent: 'flex-start'
    }
  },
  rateButton: {
    border: '1px solid #ffb400',
    color: '#ffb400',
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
    '&:hover': {
      backgroundColor: 'rgba(255, 180, 0, 0.08)'
    }
  },
  ratingStars: {
    position: 'relative',
    border: '1px solid transparent',
    transition: 'all 0.1s ease-in',
    '&:after': {
      opacity: 0,
      content: '"* RATING REQUIRED"',
      color: theme.palette.error.main,
      position: 'absolute',
      top: 33,
      fontSize: 11,
      fontWeight: 'bold',
      transition: 'opacity 0.1s ease-in'
    }
  },
  ratingRequiredTip: {
    border: `1px solid ${theme.palette.error.main}`,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    '&:after': {
      opacity: 1,
    }
  },
  thirdPartyRatingsContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    maxWidth: '78%',
    [theme.breakpoints.down(600)]: {
      maxWidth: '100%',
      marginTop: 12
    },
    [theme.breakpoints.up(565)]: {
      '& :nth-child(2)': {
        justifyContent: 'flex-end'
      }
    }
  },
  scheduleButton: {
    position: 'absolute',
    top: 10,
    right: 12,
    padding: 8,
    fontSize: 22
  },
  plexLink: {
    lineHeight: 0,
    '&:hover': {
      color: alpha(theme.palette.text.primary, 0.6)
    }
  },
  title: {
    WebkitLineClamp: 4,
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    overflowY: 'hidden',
    [theme.breakpoints.down(550)]: {
      WebkitLineClamp: 3,
      fontSize: '1.5rem',
      fontWeight: 500
    }
  }
}));

const plexSearchBaseUrl = 'https://app.plex.tv/desktop/#!/search?query=';

const MobileTransition = forwardRef(function MobileTransition(props, ref) {
  return <Slide direction="up" ref={ref} {...props} />;
});

const ActionButtons = ({
  classes,
  isMobile,
  userReview,
  toggleFavorite,
  isInWatchlist,
  onWatchlistChange
}) => (
  <Box className={isMobile ? classes.mobileActions : classes.toggleButtonsContainer}>
    <IconButton
      disabled={!userReview}
      onClick={toggleFavorite}
      aria-label={userReview?.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
    >
      {userReview?.isFavorite ? <FavoriteIcon /> : <FavoriteOutlineIcon />}
    </IconButton>
    <IconButton
      onClick={() => onWatchlistChange(isInWatchlist)}
      aria-label={isInWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
    >
      {isInWatchlist ? <WatchLaterIcon /> : <WatchLaterOutlineIcon />}
    </IconButton>
  </Box>
);

const MetadataBlock = ({
  classes,
  isMobile,
  show,
  TypeIcon,
  onScheduleOpen,
  currUserRating,
  isTooltipOpen,
  rateShow,
  toggleTooltip,
  onShowAdded
}) => (
  <>
    <Box className={isMobile ? classes.mobileMetaTop : ''} display="flex" alignItems="center" gridGap={4} width="100%">
      <TypeIcon fontSize="small" />
      <Typography variant="subtitle2" className={classes.year}>
        {show.releaseDate.slice(0, 4)}
      </Typography>
      {show.type === ShowType.TV && (
        <IconButton
          className={clsx(classes.scheduleButton, { [classes.mobileScheduleButton]: isMobile })}
          onClick={onScheduleOpen}
          aria-label="Open episode schedule"
        >
          <ScheduleIcon fontSize="inherit" />
        </IconButton>
      )}
    </Box>
    <Typography variant="h4" gutterBottom className={classes.title}>
      {show.title}
    </Typography>
    <Box display="flex" alignItems="center" flexWrap="wrap" gridGap={12} mb={1}>
      <StarButtons
        className={clsx(classes.ratingStars, { [classes.ratingRequiredTip]: isTooltipOpen })}
        avgRating={show.rating}
        userRating={currUserRating}
        maxRating={4}
        onClick={rateShow}
      />
      {show.rating ? (
        <Box className={classes.avatarDivider}>
          <AvatarGroup max={isMobile ? 3 : 4} className={classes.avatarGroup}>
            {[...show.reviews.items].sort((a, b) => b.rating - a.rating).map(({ user: { name, color }, rating }, i) => (
              <Badge key={i} color="secondary" badgeContent={rating} className={classes.badge}>
                <UserAvatar name={name} backgroundColor={color} size={avatarSize} tooltip />
              </Badge>
            ))}
          </AvatarGroup>
        </Box>
      ) : (
        <span onMouseEnter={toggleTooltip} onMouseLeave={toggleTooltip}>
          <Button
            className={classes.rateButton}
            variant="outlined"
            disabled={!currUserRating}
            onClick={() => onShowAdded(show, currUserRating)}
          >
            Rate
          </Button>
        </span>
      )}
    </Box>
  </>
);

const ThirdPartyRatings = ({ classes, show }) => (
  <Box className={classes.thirdPartyRatingsContainer}>
    {show.imdbRating !== null && (
      <ThirdPartyRating Icon={ImdbIcon} ratingText={`${show.imdbRating}/10`} mutedSuffix="/10" />
    )}
    {show.rtRating !== null && (
      <ThirdPartyRating Icon={show.rtRating >= 60 ? RtFreshIcon : RtRottenIcon} ratingText={`${show.rtRating}%`} />
    )}
  </Box>
);

const ProviderBlock = ({ classes, show, user }) => (
  (show.providerIds?.length > 0 || user.plexSearchEnabled) ? (
    <Grid container direction="row" spacing={1} className={classes.streamingSitesContainer}>
      <Grid item xs={12} className={classes.streamingSitesLabelContainer} title="Powered by JustWatch">
        <JustWatchIcon />
        <Typography variant="overline" className={classes.streamingSitesLabel}>
          Available on
        </Typography>
      </Grid>
      <Grid
        item
        xs={12}
        className={clsx(
          classes.providerLogosContainer,
          { [classes.singleProvider]: show.providerIds.length === Number(!user.plexSearchEnabled) }
        )}
      >
        {show.providerIds.map(renderProviderLogo)}
        {user.plexSearchEnabled && (
          <Tooltip title="Search your available Plex libraries">
            <Link
              className={classes.plexLink}
              href={`${plexSearchBaseUrl}${show.title}`}
              target="_blank"
              rel="noreferrer"
            >
              <PlexIcon />
            </Link>
          </Tooltip>
        )}
      </Grid>
    </Grid>
  ) : null
);

const ShowDetailsModal = ({
  show,
  user,
  userReview,
  isInWatchlist,
  onWatchlistChange,
  onFavoriteChange,
  onRatingChange,
  onShowAdded,
  onScheduleOpen,
  onClose
}) => {
  const classes = useStyles(show);
  const isMobile = useMediaQuery('(max-width:600px)');
  const [currUserRating, setCurrUserRating] = useState(userReview?.rating);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const TypeIcon = ShowType.toTwoToneIcon(show.type);

  const toggleTooltip = () => {
    if (show.rating || currUserRating) { return; }

    setIsTooltipOpen(!isTooltipOpen);
  };

  const isDeletion = (updatedUserRating) => updatedUserRating === currUserRating;

  const rateShow = (updatedUserRating) => {
    setCurrUserRating(isDeletion(updatedUserRating) ? null : updatedUserRating);

    if (show.rating) {
      onRatingChange(show, updatedUserRating, userReview?.rating);
    }
  };

  const toggleFavorite = async () => {
    try {
      const updatedReview = {
        showId: show.id,
        userId: user.id,
        isFavorite: !userReview.isFavorite
      };

      await API.graphql(graphqlOperation(updateReview, { input: updatedReview }));
      onFavoriteChange(updatedReview.isFavorite);
    } catch (err) {
      console.error('GraphQL toggle favorite failed. ', err);
    }
  };

  const getImgContainerXs = () => (show.img ? 5 : 3);

  return (
    <Dialog
      open={show !== null}
      onClose={onClose}
      className={clsx(classes.root, { [classes.mobileDialog]: isMobile })}
      aria-label={show.title}
      {...(isMobile ? { TransitionComponent: MobileTransition } : {})}
      BackdropProps={{
        classes: {
          root: clsx({ [classes.backdrop]: show.backgroundImg })
        }
      }}
    >
      <DialogContent className={classes.content}>
        {isMobile ? (
          <Box className={classes.mobileHeader}>
            {show.img && (
              <Box className={classes.mobilePoster}>
                <Image
                  src={show.img}
                  alt={show.title}
                  layout="fill"
                  objectFit="cover"
                  unoptimized
                />
              </Box>
            )}
            <Box className={classes.mobileMeta}>
              <MetadataBlock
                classes={classes}
                isMobile={isMobile}
                show={show}
                TypeIcon={TypeIcon}
                onScheduleOpen={onScheduleOpen}
                currUserRating={currUserRating}
                isTooltipOpen={isTooltipOpen}
                rateShow={rateShow}
                toggleTooltip={toggleTooltip}
                onShowAdded={onShowAdded}
              />
            </Box>
          </Box>
        ) : null}

        {isMobile ? (
          <>
            <ActionButtons
              classes={classes}
              isMobile={isMobile}
              userReview={userReview}
              toggleFavorite={toggleFavorite}
              isInWatchlist={isInWatchlist}
              onWatchlistChange={onWatchlistChange}
            />
            {show.description && (
              <DialogContentText className={classes.showDesc}>
                {show.description}
              </DialogContentText>
            )}
            <ThirdPartyRatings classes={classes} show={show} />
            <ProviderBlock classes={classes} show={show} user={user} />
          </>
        ) : (
          <Grid container spacing={2} direction="row">
            <Grid
              item
              container
              xs={getImgContainerXs()}
              direction="column"
              justifyContent="flex-start"
              className={classes.leftColumn}
            >
              {show.img && (
                <Image
                  src={show.img}
                  alt={show.title}
                  width={233.33}
                  height={350}
                  unoptimized
                />
              )}
              <ActionButtons
                classes={classes}
                isMobile={isMobile}
                userReview={userReview}
                toggleFavorite={toggleFavorite}
                isInWatchlist={isInWatchlist}
                onWatchlistChange={onWatchlistChange}
              />
            </Grid>

              <Grid item container xs direction="column" justifyContent="space-between" wrap="nowrap">
              <Grid item xs>
              <Box display="flex" alignItems="center" gridGap={4}>
                <TypeIcon fontSize="small" />
                <Typography variant="subtitle2" className={classes.year}>
                  {show.releaseDate.slice(0, 4)}
                </Typography>
              </Box>
              <Typography variant="h4" gutterBottom className={classes.title}>
                {show.title}
              </Typography>
              {show.type === ShowType.TV && (
                <IconButton className={classes.scheduleButton} onClick={onScheduleOpen}>
                  <ScheduleIcon fontSize="inherit" />
                </IconButton>
              )}
            </Grid>

            <Grid item container xs spacing={2} direction="row">
              <Grid item style={{ paddingRight: 40 }}>
                <StarButtons
                  className={clsx(classes.ratingStars, { [classes.ratingRequiredTip]: isTooltipOpen })}
                  avgRating={show.rating}
                  userRating={currUserRating}
                  maxRating={4}
                  onClick={rateShow}
                />
              </Grid>
              <Grid item xs style={{ paddingRight: 0 }}>
                {show.rating ? (
                  <AvatarGroup max={isMobile ? 3 : 4} className={classes.avatarGroup}>
                    {[...show.reviews.items].sort((a, b) => b.rating - a.rating).map(({ user: { name, color }, rating }, i) => (
                      <Badge key={i} color="secondary" badgeContent={rating} className={classes.badge}>
                        <UserAvatar name={name} backgroundColor={color} size={avatarSize} tooltip />
                      </Badge>
                    ))}
                  </AvatarGroup>
                ) : (
                  <span onMouseEnter={toggleTooltip} onMouseLeave={toggleTooltip}>
                    <Button
                      className={classes.rateButton}
                      variant="outlined"
                      disabled={!currUserRating}
                      onClick={() => onShowAdded(show, currUserRating)}
                    >
                      Rate
                    </Button>
                  </span>
                )}
              </Grid>
            </Grid>

            {show.description && (
              <DialogContentText className={classes.showDesc}>
                {show.description}
              </DialogContentText>
            )}

            <Grid
              item
              container
              xs
              spacing={1}
              className={classes.thirdPartyRatingsContainer}
              direction="row"
            >
              {show.imdbRating !== null && (
                <ThirdPartyRating Icon={ImdbIcon} ratingText={`${show.imdbRating}/10`} mutedSuffix="/10" />
              )}
              {show.rtRating !== null && (
                <ThirdPartyRating Icon={show.rtRating >= 60 ? RtFreshIcon : RtRottenIcon} ratingText={`${show.rtRating}%`} />
              )}
            </Grid>

            <Grid
              item
              container
              xs
              spacing={3}
              className={classes.streamingSitesContainer}
              direction="row"
            >
              {(show.providerIds?.length > 0 || user.plexSearchEnabled) && (
                <>
                  <Grid item xs className={classes.streamingSitesLabelContainer} title="Powered by JustWatch">
                    <JustWatchIcon />
                    <Typography variant="overline" className={classes.streamingSitesLabel}>
                      Available on
                    </Typography>
                  </Grid>
                  <Grid
                    item
                    xs
                    className={clsx(
                      classes.providerLogosContainer,
                      { [classes.singleProvider]: show.providerIds.length === Number(!user.plexSearchEnabled) }
                    )}
                  >
                    {show.providerIds.map(renderProviderLogo)}

                    {user.plexSearchEnabled && (
                      <Tooltip title="Search your available Plex libraries">
                        <Link
                          className={classes.plexLink}
                          href={`${plexSearchBaseUrl}${show.title}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <PlexIcon />
                        </Link>
                      </Tooltip>
                    )}
                  </Grid>
                </>
              )}
            </Grid>
          </Grid>
          </Grid>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ShowDetailsModal;