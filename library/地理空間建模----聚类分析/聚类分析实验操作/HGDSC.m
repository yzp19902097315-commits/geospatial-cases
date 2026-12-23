function IDX = HGDSC(data, threshold)
%DBSC  A Hybrid Spatial Clustering Method Based on Graph Theory and
%Spatial Density.
%  Syntax:
%     IDX = HGDSC(data, threshold)
%  Inputs:
%     * data -- <npts-by-d double>(d>2),spatial data with multidimensional
%     attributes, each row refers one station observation, the first two 
%     columns are spatial coordinates of the station or area center,
%     e.g.  data:
%             [x1, y1, z11, z12, z13, ...]
%             [x2, y2, z21, z22, z23, ...]
%                    ...
%             [xn, yn, zn1, zn2, zn3 ,...]
%     * threshold -- <1-by-1 double>, treshold of attribute similarity;
%  Output:
%     IDX -- cluster id corrspanding to points in data;
%  Reference:
%     [1] LIU,et al.A density-based spatial clustering algorithm considering
%     both spatial proximity and attribute similarity.Computers &
%     Geosciences,2012,46,296-309
%
%  See also  DelaunayTri
%
%  Copyright 2012-2013,
%  Authors: LIU Qiliang, Department of Land Surveying and Geo-Informatics, 
%                        The Hong Kong Polytechnic University, Hong Kong
%                        E-mail: qiliang.liu@connect.polyu.hk
%           Tang Jianbo, Department of Surveying and Geo-informatics, 
%                        Central South University, Changsha, China
%                        E-mail: tang_csu@126.com
%  This code may be freely used and distributed, so long as it maintains
%  this copyright line.
%  Revision: 1.0,   $Date: 2013/03/18 22:30:20 $
%

% Checking input arguments
if nargin<1 || isempty(data)
    error('Not enough input arguments.');
end
if nargin<2
    threshold = []; % if empty, threshold will be set later
end
[~, dims] = size(data);
if dims<3
    error('The first inputs is not valid.');
end
if size(data,2)>=2
    data = [data(:,1:2), standard(data(:,3:end))]; % standarlizing
end

% Get spatial neighbours of every points in dataset
[connect] = neighbours(data(:,1),data(:,2),1,2);
% spatial connect
figure('Position',[100,215,560,420]);
plotnn(data(:,1:2), connect);
set(gca, 'FontSize', 12, 'FontWeight','bold');
title('Spatial connected relationship');
xlabel('X');
ylabel('Y');
drawnow;

% If threshold is empty, estimate it with mean value of attribute distance
% of all points or units
if isempty(threshold)
    % defalut value of threshold
    nn = knnsearchx(data(:,1:2));
    AI = sqrt(sum((data(:,3:end)-data(nn,3:end)).^2,2));
    threshold = mean(AI);
    clear  nn  AI;
end

% Density index
[type,neighbor,order] = density_index(data,connect,threshold);

% Clustering
IDX = expanding(data,type,neighbor,order,threshold);

% Removing clusters with too less members
MinPts = 3; % minimum points in a cluster
IDX = rmcluster(IDX, MinPts);
% figure
figure('Position',[678,215,560,420]);
scattx(data(:,1:2), IDX);
set(gca, 'FontSize', 12, 'FontWeight','bold');
title('Clusters detected by DBSC');
xlabel('X');
ylabel('Y');
drawnow;
end % HGDSC

