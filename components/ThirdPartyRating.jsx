import { Grid, makeStyles, Typography } from '@material-ui/core';

const useStyles = makeStyles({
  root: {
    alignItems: 'center',
    display: 'flex'
  },
  label: {
    fontSize: 17,
    fontWeight: 500,
    padding: '1px 0px 0px 8px',
  }
});

const ThirdPartyRating = ({ Icon, ratingText, mutedSuffix }) => {
  const classes = useStyles();

  return (
    <Grid item xs className={classes.root}>
      <Icon height="24" />
      <Typography variant="caption" className={classes.label}>
        {mutedSuffix && ratingText.endsWith(mutedSuffix) ? (
          <>
            {ratingText.slice(0, -mutedSuffix.length)}
            <span style={{ color: 'rgba(255, 255, 255, 0.55)' }}>{mutedSuffix}</span>
          </>
        ) : ratingText}
      </Typography>
    </Grid>
  );
};

export default ThirdPartyRating;